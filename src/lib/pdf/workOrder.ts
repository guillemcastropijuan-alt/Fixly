import type { jsPDF } from 'jspdf'
import type { Appliance, Client, CompanySettings, Repair } from '../../types'
import { STATUS_LABEL } from '../status'

// Parte de trabajo en PDF (A4). jsPDF se carga solo cuando hace falta,
// para no hacer más pesada la carga inicial de la app.

export interface WorkOrderData {
  company: CompanySettings
  client: Client
  appliance: Appliance
  repair: Repair
}

const BRAND: [number, number, number] = [29, 91, 216]
const TEXT: [number, number, number] = [15, 23, 42]
const MUTED: [number, number, number] = [100, 116, 139]
const LINE: [number, number, number] = [226, 232, 240]
const SOFT: [number, number, number] = [244, 246, 249]

const PAGE_W = 210
const PAGE_H = 297
const M = 16 // margen
const CONTENT_W = PAGE_W - M * 2

const euro = (n: number) =>
  new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) + ' €'
const date = (iso: string) => new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso))

export function workOrderFileName(repair: Repair) {
  return `Parte-${repair.reference}.pdf`
}

export async function buildWorkOrderPdf({ company, client, appliance, repair }: WorkOrderData): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  doc.setProperties({ title: `Parte de trabajo ${repair.reference}`, author: company.name, creator: 'Bolty' })

  let y = M

  // ---------- Cabecera: empresa a la izquierda, documento a la derecha ----------
  doc.setFillColor(...BRAND)
  doc.rect(0, 0, PAGE_W, 3, 'F')

  y = 18
  doc.setFont('helvetica', 'bold').setFontSize(16).setTextColor(...TEXT)
  doc.text(company.name || 'Mi empresa', M, y)
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...MUTED)
  const companyLines = [
    company.taxId && `NIF: ${company.taxId}`,
    company.address,
    [company.phone, company.email].filter(Boolean).join(' · '),
  ].filter(Boolean) as string[]
  companyLines.forEach((l, i) => doc.text(l, M, y + 6 + i * 4.5))

  doc.setFont('helvetica', 'bold').setFontSize(13).setTextColor(...BRAND)
  doc.text('PARTE DE TRABAJO', PAGE_W - M, y, { align: 'right' })
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...MUTED)
  doc.text(`Nº ${repair.reference}`, PAGE_W - M, y + 6, { align: 'right' })
  doc.text(`Fecha: ${date(new Date().toISOString())}`, PAGE_W - M, y + 10.5, { align: 'right' })
  doc.text(`Entrada: ${date(repair.createdAt)}`, PAGE_W - M, y + 15, { align: 'right' })

  y = Math.max(y + 6 + companyLines.length * 4.5, y + 15) + 8
  doc.setDrawColor(...LINE).setLineWidth(0.3).line(M, y, PAGE_W - M, y)
  y += 7

  // ---------- Cliente y equipo en dos columnas ----------
  const colW = (CONTENT_W - 6) / 2
  const clientRows: [string, string][] = [
    ['Nombre', client.name],
    ['Teléfono', client.phone],
    ...(client.email ? ([['Correo', client.email]] as [string, string][]) : []),
    ['Dirección', [client.address, [client.postalCode, client.city].filter(Boolean).join(' ')].filter(Boolean).join(', ')],
  ]
  const applianceRows: [string, string][] = [
    ['Equipo', appliance.type],
    ['Marca', appliance.brand],
    ['Modelo', appliance.model || '—'],
    ...(appliance.serialNumber ? ([['Nº de serie', appliance.serialNumber]] as [string, string][]) : []),
  ]
  const h1 = infoBox(doc, 'CLIENTE', clientRows, M, y, colW, true)
  const h2 = infoBox(doc, 'ELECTRODOMÉSTICO', applianceRows, M + colW + 6, y, colW, true)
  const boxH = Math.max(h1, h2)
  infoBox(doc, 'CLIENTE', clientRows, M, y, colW, false, boxH)
  infoBox(doc, 'ELECTRODOMÉSTICO', applianceRows, M + colW + 6, y, colW, false, boxH)
  y += boxH + 8

  // ---------- Bloques de texto ----------
  const sections: [string, string | undefined][] = [
    ['Avería indicada por el cliente', repair.problem],
    ['Diagnóstico', repair.diagnosis],
    ['Trabajo realizado', repair.workDone],
    ['Piezas utilizadas', repair.parts],
  ]
  for (const [title, body] of sections) {
    if (!body?.trim()) continue
    y = textSection(doc, title, body.trim(), y)
  }

  // ---------- Importes ----------
  const base = round(repair.laborCost + repair.partsCost)
  const vatRate = company.defaultVat ?? 21
  const vat = round((base * vatRate) / 100)
  const total = round(base + vat)
  const rows: [string, string][] = [
    ['Mano de obra', euro(repair.laborCost)],
    ['Piezas', euro(repair.partsCost)],
    ['Base imponible', euro(base)],
    [`IVA (${formatPct(vatRate)} %)`, euro(vat)],
  ]
  const tableH = rows.length * 7 + 12
  y = ensureSpace(doc, y, tableH + 4)
  const tW = 86
  const tX = PAGE_W - M - tW
  doc.setFont('helvetica', 'normal').setFontSize(10)
  rows.forEach(([label, value], i) => {
    const ry = y + i * 7
    if (i === 2) doc.setDrawColor(...LINE).line(tX, ry - 4.5, PAGE_W - M, ry - 4.5)
    doc.setTextColor(...MUTED).text(label, tX + 2, ry)
    doc.setTextColor(...TEXT).text(value, PAGE_W - M - 2, ry, { align: 'right' })
  })
  const totY = y + rows.length * 7 - 2
  doc.setFillColor(...BRAND).roundedRect(tX, totY, tW, 10, 1.5, 1.5, 'F')
  doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(255, 255, 255)
  doc.text('TOTAL', tX + 3, totY + 6.6)
  doc.text(euro(total), PAGE_W - M - 3, totY + 6.6, { align: 'right' })

  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...MUTED)
  doc.text(`Estado: ${STATUS_LABEL[repair.status]}`, M, y)
  y = totY + 10 + 14

  // ---------- Firmas ----------
  y = ensureSpace(doc, y, 34)
  const sW = (CONTENT_W - 10) / 2
  for (const [i, label] of ['Firma del técnico', 'Conformidad del cliente'].entries()) {
    const x = M + i * (sW + 10)
    doc.setDrawColor(...LINE).setLineWidth(0.3).roundedRect(x, y, sW, 26, 2, 2, 'S')
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...MUTED)
    doc.text(label, x + 3, y + 5)
  }

  // ---------- Pie en todas las páginas ----------
  const pages = doc.getNumberOfPages()
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p)
    doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...MUTED)
    doc.text(`${company.name} · Parte ${repair.reference}`, M, PAGE_H - 8)
    doc.text(`Página ${p} de ${pages}`, PAGE_W - M, PAGE_H - 8, { align: 'right' })
  }

  return doc.output('blob')
}

function round(n: number) {
  return Math.round(n * 100) / 100
}

function formatPct(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace('.', ',')
}

/** Cuadro con título y filas etiqueta/valor. Con measure=true solo calcula su altura. */
function infoBox(doc: jsPDF, title: string, rows: [string, string][], x: number, y: number, w: number, measure: boolean, fixedH?: number) {
  const labelW = 22
  const valueW = w - labelW - 8
  doc.setFontSize(9)
  const lines = rows.map(([, v]) => doc.splitTextToSize(v || '—', valueW) as string[])
  const h = 12 + lines.reduce((s, l) => s + l.length * 4.4 + 1.2, 0) + 2
  if (measure) return h

  doc.setFillColor(...SOFT).roundedRect(x, y, w, fixedH ?? h, 2, 2, 'F')
  doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...BRAND)
  doc.text(title, x + 4, y + 6.5)
  let ry = y + 12.5
  rows.forEach(([label], i) => {
    doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...MUTED)
    doc.text(label, x + 4, ry)
    doc.setFontSize(9).setTextColor(...TEXT)
    doc.text(lines[i], x + 4 + labelW, ry)
    ry += lines[i].length * 4.4 + 1.2
  })
  return fixedH ?? h
}

/** Título + párrafo, con salto de página si no cabe. */
function textSection(doc: jsPDF, title: string, body: string, y: number) {
  doc.setFontSize(10)
  const lines = doc.splitTextToSize(body, CONTENT_W) as string[]
  y = ensureSpace(doc, y, 12 + Math.min(lines.length, 3) * 5)
  doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...BRAND)
  doc.text(title.toUpperCase(), M, y)
  y += 5.5
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(...TEXT)
  for (const line of lines) {
    y = ensureSpace(doc, y, 6)
    doc.text(line, M, y)
    y += 5
  }
  return y + 5
}

function ensureSpace(doc: jsPDF, y: number, needed: number) {
  if (y + needed <= PAGE_H - 18) return y
  doc.addPage()
  return M + 4
}
