import type { Repair, RepairStatus } from '../types'

// Garantía de las reparaciones de aparatos de uso doméstico: 3 meses desde la
// entrega (Real Decreto 58/1988).
export const WARRANTY_MONTHS = 3

export function warrantyEnd(deliveredAt: string) {
  const d = new Date(deliveredAt)
  const day = d.getDate()
  d.setMonth(d.getMonth() + WARRANTY_MONTHS)
  if (d.getDate() !== day) d.setDate(0) // 30 nov + 3 meses = último día de febrero
  return d
}

/** Última reparación entregada de este equipo que sigue en garantía, si la hay. */
export function activeWarranty(repairs: Repair[], applianceId: string, exceptId?: string) {
  const now = new Date()
  return repairs
    .filter((r) => r.applianceId === applianceId && r.id !== exceptId && r.status === 'entregada' && r.deliveredAt && warrantyEnd(r.deliveredAt) >= now)
    .sort((a, b) => b.deliveredAt!.localeCompare(a.deliveredAt!))[0]
}

export const deliveredAfter = (status: RepairStatus) => (status === 'entregada' ? new Date().toISOString() : undefined)
