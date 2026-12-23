import type { Repair } from '../types'

const cents = (n: number) => Math.round((Number(n) || 0) * 100)

/** Total de la reparación con IVA, redondeado igual que en el parte. */
export function repairTotal(r: Pick<Repair, 'laborCost' | 'partsCost'>, vat: number) {
  const base = cents(r.laborCost) + cents(r.partsCost)
  return (base + Math.round((base * vat) / 100)) / 100
}

/** Trabajo acabado, con importe y sin cobrar. */
export const isUnpaid = (r: Repair) => !r.paidAt && (r.status === 'finalizada' || r.status === 'entregada') && r.laborCost + r.partsCost > 0

export const sumTotals = (list: Repair[], vat: number) => Math.round(list.reduce((s, r) => s + repairTotal(r, vat) * 100, 0)) / 100
