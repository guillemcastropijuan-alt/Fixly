import { numberLabel } from '../format'
import type { Appliance, Client, CompanySettings, Repair } from '../../types'
import type { PdfPhoto } from './photos'
import { STATUS_LABEL } from '../status'
import { M, MUTED, ensureSpace, applianceRows, clientRows, euro, footer, header, infoBoxes, newDoc, pct, pdfDate, photoPages, signatureBoxes, textSection, totalsBlock } from './common'

// Parte de trabajo en PDF (A4).

export interface WorkOrderData {
  company: CompanySettings
  client: Client
  appliance: Appliance
  repair: Repair
  /** Firma del cliente (PNG en data URL). */
  signature?: string
  photos?: PdfPhoto[]
}

export function workOrderFileName(repair: Repair) {
  return `Parte-${repair.reference}.pdf`
}

export async function buildWorkOrderPdf({ company, client, appliance, repair, signature, photos = [] }: WorkOrderData): Promise<Blob> {
  const doc = await newDoc(`Parte de trabajo ${repair.reference}`, company)

  let y = header(doc, company, 'PARTE DE TRABAJO', [
    numberLabel(repair.reference),
    `Fecha: ${pdfDate(new Date().toISOString())}`,
    `Entrada: ${pdfDate(repair.createdAt)}`,
  ])
  y = infoBoxes(doc, y, [
    { title: 'CLIENTE', rows: clientRows(client) },
    { title: 'ELECTRODOMÉSTICO', rows: applianceRows(appliance) },
  ])

  const sections: [string, string | undefined][] = [
    ['Avería indicada por el cliente', repair.problem],
    ['Diagnóstico', repair.diagnosis],
    ['Trabajo realizado', repair.workDone],
    ['Piezas utilizadas', repair.parts],
  ]
  for (const [title, body] of sections) if (body?.trim()) y = textSection(doc, title, body.trim(), y)

  const laborC = Math.round(repair.laborCost * 100)
  const partsC = Math.round(repair.partsCost * 100)
  const baseC = laborC + partsC
  const vatRate = company.defaultVat ?? 21
  const vatC = Math.round((baseC * vatRate) / 100)
  y = totalsBlock(
    doc,
    y,
    [
      ['Mano de obra', euro(laborC / 100)],
      ['Piezas', euro(partsC / 100)],
      ['Base imponible', euro(baseC / 100)],
      [`IVA (${pct(vatRate)} %)`, euro(vatC / 100)],
    ],
    euro((baseC + vatC) / 100),
    `Estado: ${STATUS_LABEL[repair.status]}`,
  )
  y = ensureSpace(doc, y, 46)
  doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...MUTED)
  doc.text('La reparación tiene una garantía de 3 meses desde la entrega del aparato.', M, y)
  doc.text('Este documento no es una factura.', M, y + 4.5)
  signatureBoxes(doc, y + 10, ['Firma del técnico', 'Conformidad del cliente'], [undefined, signature])
  if (photos.length) photoPages(doc, photos)
  footer(doc, `${company.name} · Parte ${repair.reference}`)
  return doc.output('blob')
}
