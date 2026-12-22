import type { jsPDF } from 'jspdf'
import type { CompanySettings } from '../../types'

// Piezas comunes de los documentos PDF (parte de trabajo y presupuesto).

export const BRAND: [number, number, number] = [29, 91, 216]
export const TEXT: [number, number, number] = [15, 23, 42]
export const MUTED: [number, number, number] = [100, 116, 139]
export const LINE: [number, number, number] = [226, 232, 240]
export const SOFT: [number, number, number] = [244, 246, 249]

export const PAGE_W = 210
export const PAGE_H = 297
export const M = 16
export const CONTENT_W = PAGE_W - M * 2

export const euro = (n: number) =>
  new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) + ' €'
export const pdfDate = (iso: string) =>
  new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso.length === 10 ? `${iso}T12:00:00` : iso))
export const pct = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace('.', ','))

export async function newDoc(title: string, company: CompanySettings) {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  doc.setProperties({ title, author: company.name, creator: 'Bolty' })
  return doc
}

/** Cabecera: empresa a la izquierda; tipo de documento y datos a la derecha. Devuelve la nueva y. */
export function header(doc: jsPDF, company: CompanySettings, docTitle: string, rightLines: string[]) {
  doc.setFillColor(...BRAND)
  doc.rect(0, 0, PAGE_W, 3, 'F')
  const y = 18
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
  doc.text(docTitle, PAGE_W - M, y, { align: 'right' })
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...MUTED)
  rightLines.forEach((l, i) => doc.text(l, PAGE_W - M, y + 6 + i * 4.5, { align: 'right' }))

  const bottom = y + 6 + Math.max(companyLines.length, rightLines.length) * 4.5 + 4
  doc.setDrawColor(...LINE).setLineWidth(0.3).line(M, bottom, PAGE_W - M, bottom)
  return bottom + 7
}

/** Uno o dos cuadros de datos lado a lado, con la misma altura. Devuelve la nueva y. */
export function infoBoxes(doc: jsPDF, y: number, boxes: { title: string; rows: [string, string][] }[]) {
  const gap = 6
  const w = boxes.length === 1 ? CONTENT_W : (CONTENT_W - gap) / 2
  const h = Math.max(...boxes.map((b) => infoBox(doc, b.title, b.rows, 0, 0, w, true)))
  boxes.forEach((b, i) => infoBox(doc, b.title, b.rows, M + i * (w + gap), y, w, false, h))
  return y + h + 8
}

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
export function textSection(doc: jsPDF, title: string, body: string, y: number) {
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

/** Tabla de importes a la derecha con la fila TOTAL destacada. Devuelve la nueva y. */
export function totalsBlock(doc: jsPDF, y: number, rows: [string, string][], total: string, leftNote?: string) {
  y = ensureSpace(doc, y, rows.length * 7 + 16)
  const tW = 86
  const tX = PAGE_W - M - tW
  doc.setFont('helvetica', 'normal').setFontSize(10)
  rows.forEach(([label, value], i) => {
    const ry = y + i * 7
    if (i > 0 && i === rows.length - 2) doc.setDrawColor(...LINE).line(tX, ry - 4.5, PAGE_W - M, ry - 4.5)
    doc.setTextColor(...MUTED).text(label, tX + 2, ry)
    doc.setTextColor(...TEXT).text(value, PAGE_W - M - 2, ry, { align: 'right' })
  })
  const totY = y + rows.length * 7 - 2
  doc.setFillColor(...BRAND).roundedRect(tX, totY, tW, 10, 1.5, 1.5, 'F')
  doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(255, 255, 255)
  doc.text('TOTAL', tX + 3, totY + 6.6)
  doc.text(total, PAGE_W - M - 3, totY + 6.6, { align: 'right' })
  if (leftNote) {
    doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...MUTED)
    doc.text(leftNote, M, y)
  }
  return totY + 10 + 12
}

/** Recuadros de firma. Cada uno puede llevar la imagen de una firma (PNG en data URL). */
export function signatureBoxes(doc: jsPDF, y: number, labels: string[], images: (string | undefined)[] = []) {
  y = ensureSpace(doc, y, 34)
  const w = labels.length === 1 ? 88 : (CONTENT_W - 10) / 2
  const h = 26
  labels.forEach((label, i) => {
    const x = labels.length === 1 ? PAGE_W - M - w : M + i * (w + 10)
    doc.setDrawColor(...LINE).setLineWidth(0.3).roundedRect(x, y, w, h, 2, 2, 'S')
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...MUTED)
    doc.text(label, x + 3, y + 5)
    const img = images[i]
    if (img) {
      try {
        const props = doc.getImageProperties(img)
        const boxW = w - 6
        const boxH = h - 9
        const scale = Math.min(boxW / props.width, boxH / props.height)
        const iw = props.width * scale
        const ih = props.height * scale
        doc.addImage(img, 'PNG', x + 3 + (boxW - iw) / 2, y + 7 + (boxH - ih) / 2, iw, ih)
      } catch {
        /* si la imagen no se puede leer, el recuadro queda vacío */
      }
    }
  })
  return y + h + 6
}

/** Pie con nombre y número de página en todas las páginas. */
export function footer(doc: jsPDF, text: string) {
  const pages = doc.getNumberOfPages()
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p)
    doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...MUTED)
    doc.text(text, M, PAGE_H - 8)
    doc.text(`Página ${p} de ${pages}`, PAGE_W - M, PAGE_H - 8, { align: 'right' })
  }
}

export function ensureSpace(doc: jsPDF, y: number, needed: number) {
  if (y + needed <= PAGE_H - 18) return y
  doc.addPage()
  return M + 4
}

export function clientRows(c: { name: string; phone: string; email?: string; address: string; postalCode: string; city: string }): [string, string][] {
  return [
    ['Nombre', c.name],
    ['Teléfono', c.phone],
    ...(c.email ? ([['Correo', c.email]] as [string, string][]) : []),
    ['Dirección', [c.address, [c.postalCode, c.city].filter(Boolean).join(' ')].filter(Boolean).join(', ')],
  ]
}

export function applianceRows(a: { type: string; brand: string; model: string; serialNumber?: string }): [string, string][] {
  return [
    ['Equipo', a.type],
    ['Marca', a.brand],
    ['Modelo', a.model || '—'],
    ...(a.serialNumber ? ([['Nº de serie', a.serialNumber]] as [string, string][]) : []),
  ]
}
