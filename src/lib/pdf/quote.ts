import { numberLabel } from '../format'
import type { jsPDF } from 'jspdf'
import type { Appliance, Client, CompanySettings, Quote } from '../../types'
import { itemAmount, quoteTotals } from '../quotes'
import {
  BRAND, CONTENT_W, LINE, M, MUTED, PAGE_W, SOFT, TEXT,
  applianceRows, clientRows, ensureSpace, euro, footer, header, infoBoxes, newDoc, pct, pdfDate, signatureBoxes, textSection, totalsBlock,
} from './common'

// Presupuesto en PDF (A4).

export interface QuotePdfData {
  company: CompanySettings
  client: Client
  appliance?: Appliance
  quote: Quote
}

export const QUOTE_VALIDITY_DAYS = 30

export function quoteFileName(quote: Quote) {
  return `Presupuesto-${quote.reference}.pdf`
}

export async function buildQuotePdf({ company, client, appliance, quote }: QuotePdfData): Promise<Blob> {
  const doc = await newDoc(`Presupuesto ${quote.reference}`, company)

  let y = header(doc, company, 'PRESUPUESTO', [numberLabel(quote.reference), `Fecha: ${pdfDate(quote.issuedOn)}`, `Válido ${QUOTE_VALIDITY_DAYS} días`])
  y = infoBoxes(doc, y, [
    { title: 'CLIENTE', rows: clientRows(client) },
    ...(appliance ? [{ title: 'ELECTRODOMÉSTICO', rows: applianceRows(appliance) }] : []),
  ])

  if (quote.description.trim()) y = textSection(doc, 'Descripción de los trabajos', quote.description.trim(), y)

  y = itemsTable(doc, y, quote)

  const t = quoteTotals(quote)
  y = totalsBlock(doc, y + 2, [['Base imponible', euro(t.base)], [`IVA (${pct(quote.vatRate)} %)`, euro(t.vat)]], euro(t.total))

  doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...MUTED)
  const note = doc.splitTextToSize(
    `Presupuesto válido durante ${QUOTE_VALIDITY_DAYS} días desde su fecha. Los precios de los conceptos no llevan IVA; el total sí lo incluye. Si durante la reparación aparece otra avería, se informará al cliente antes de continuar.`,
    CONTENT_W,
  ) as string[]
  y = ensureSpace(doc, y, note.length * 4 + 6)
  doc.text(note, M, y)
  y += note.length * 4 + 8

  signatureBoxes(doc, y, ['Aceptación del cliente (firma y fecha)'])
  footer(doc, `${company.name} · Presupuesto ${quote.reference}`)
  return doc.output('blob')
}

function itemsTable(doc: jsPDF, y: number, quote: Quote) {
  const cols = { concept: M + 3, qty: M + 118, price: M + 148, amount: PAGE_W - M - 3 }
  const conceptW = 108

  const head = (yy: number) => {
    doc.setFillColor(...SOFT).roundedRect(M, yy - 5, CONTENT_W, 8, 1.5, 1.5, 'F')
    doc.setFont('helvetica', 'bold').setFontSize(8).setTextColor(...BRAND)
    doc.text('CONCEPTO', cols.concept, yy)
    doc.text('CANT.', cols.qty, yy, { align: 'right' })
    doc.text('PRECIO', cols.price, yy, { align: 'right' })
    doc.text('IMPORTE', cols.amount, yy, { align: 'right' })
    return yy + 8
  }

  y = ensureSpace(doc, y, 24)
  y = head(y)
  if (!quote.items.length) {
    doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(...MUTED)
    doc.text('Sin conceptos', cols.concept, y)
    return y + 8
  }
  for (const item of quote.items) {
    doc.setFont('helvetica', 'normal').setFontSize(10)
    const lines = doc.splitTextToSize(item.concept || 'Concepto', conceptW) as string[]
    const h = lines.length * 5 + 2
    const before = y
    y = ensureSpace(doc, y, h + 2)
    if (y < before) y = head(y) // nueva página: repetir cabecera
    doc.setTextColor(...TEXT).text(lines, cols.concept, y)
    doc.text(qtyText(item.quantity), cols.qty, y, { align: 'right' })
    doc.text(euro(item.unitPrice), cols.price, y, { align: 'right' })
    doc.text(euro(itemAmount(item)), cols.amount, y, { align: 'right' })
    y += h
    doc.setDrawColor(...LINE).setLineWidth(0.2).line(M, y - 3, PAGE_W - M, y - 3)
    y += 2
  }
  return y + 2
}

function qtyText(q: number) {
  return Number.isInteger(q) ? String(q) : String(q).replace('.', ',')
}
