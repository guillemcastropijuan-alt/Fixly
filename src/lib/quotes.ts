import type { Quote, QuoteItem, QuoteItemKind, QuoteStatus } from '../types'

export const QUOTE_STATUSES: QuoteStatus[] = ['borrador', 'enviado', 'aceptado', 'rechazado']

export const QUOTE_STATUS_LABEL: Record<QuoteStatus, string> = {
  borrador: 'Borrador',
  enviado: 'Enviado',
  aceptado: 'Aceptado',
  rechazado: 'Rechazado',
}

export const QUOTE_STATUS_STYLE: Record<QuoteStatus, { badge: string; dot: string }> = {
  borrador: { badge: 'bg-slate-100 text-slate-700 ring-slate-200', dot: 'bg-slate-400' },
  enviado: { badge: 'bg-sky-50 text-sky-800 ring-sky-200', dot: 'bg-sky-500' },
  aceptado: { badge: 'bg-emerald-50 text-emerald-800 ring-emerald-200', dot: 'bg-emerald-500' },
  rechazado: { badge: 'bg-red-50 text-red-700 ring-red-200', dot: 'bg-red-500' },
}

export const ITEM_KIND_LABEL: Record<QuoteItemKind, string> = {
  mano_obra: 'Mano de obra',
  pieza: 'Pieza',
  otro: 'Otro',
}

// Todo se calcula en céntimos para que el redondeo coincida con la base de datos.
const cents = (n: number) => Math.round((Number(n) || 0) * 100)

export const itemAmount = (i: Pick<QuoteItem, 'quantity' | 'unitPrice'>) =>
  Math.round((Number(i.quantity) || 0) * cents(i.unitPrice)) / 100

export function quoteTotals(q: Pick<Quote, 'items' | 'vatRate'>) {
  const baseC = q.items.reduce((s, i) => s + Math.round((Number(i.quantity) || 0) * cents(i.unitPrice)), 0)
  const vatC = Math.round((baseC * (Number(q.vatRate) || 0)) / 100)
  return { base: baseC / 100, vat: vatC / 100, total: (baseC + vatC) / 100 }
}

/** Importes que pasan a la reparación al aceptar: piezas por un lado, el resto como mano de obra. */
export function quoteToRepairCosts(q: Pick<Quote, 'items'>) {
  let laborC = 0
  let partsC = 0
  for (const i of q.items) {
    const a = Math.round((Number(i.quantity) || 0) * cents(i.unitPrice))
    if (i.kind === 'pieza') partsC += a
    else laborC += a
  }
  return { laborCost: laborC / 100, partsCost: partsC / 100 }
}
