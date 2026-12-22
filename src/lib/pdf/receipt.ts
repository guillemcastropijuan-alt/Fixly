import { numberLabel } from '../format'
import { applianceRows, clientRows, footer, header, infoBoxes, newDoc, pdfDate, signatureBoxes, textSection, MUTED, M, CONTENT_W } from './common'
import type { WorkOrderData } from './workOrder'

// Resguardo de depósito: el papel que se entrega cuando el técnico se lleva el aparato.

export const receiptFileName = (reference: string) => `Resguardo-${reference}.pdf`

export async function buildReceiptPdf({ company, client, appliance, repair }: Omit<WorkOrderData, 'signature'>): Promise<Blob> {
  const doc = await newDoc(`Resguardo de depósito ${repair.reference}`, company)
  let y = header(doc, company, 'RESGUARDO DE DEPÓSITO', [numberLabel(repair.reference), `Fecha: ${pdfDate(new Date().toISOString())}`])
  const appliancePart = applianceRows(appliance)
  if (!appliance.serialNumber) appliancePart.push(['Nº de serie', '—'])
  y = infoBoxes(doc, y, [
    { title: 'CLIENTE', rows: clientRows(client) },
    { title: 'APARATO QUE SE DEJA', rows: appliancePart },
  ])
  y = textSection(doc, 'Avería indicada por el cliente', repair.problem.trim() || '—', y)
  y = textSection(doc, 'Estado del aparato y accesorios que se dejan', '_'.repeat(86), y)
  y = textSection(doc, 'Fecha prevista de entrega', '____ / ____ / ________', y)
  doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...MUTED)
  const note = doc.splitTextToSize('Presente este resguardo para recoger el aparato. La reparación tiene una garantía de 3 meses desde la entrega.', CONTENT_W) as string[]
  doc.text(note, M, y)
  signatureBoxes(doc, y + note.length * 4 + 6, ['Firma y sello del servicio técnico', 'Firma del cliente'])
  footer(doc, `${company.name} · Resguardo ${repair.reference}`)
  return doc.output('blob')
}
