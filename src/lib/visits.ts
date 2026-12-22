import type { Repair } from '../types'

const pad = (n: number) => String(n).padStart(2, '0')
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export const todayKey = () => dayKey(new Date())

/** Valor para <input type="datetime-local">, en hora local. */
export function toLocalInput(iso: string) {
  const d = new Date(iso)
  return `${dayKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export const formatTime = (iso: string) => new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })

export function dayLabel(d: Date) {
  const today = new Date()
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1)
  const text = d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })
  if (dayKey(d) === dayKey(today)) return `Hoy, ${text}`
  if (dayKey(d) === dayKey(tomorrow)) return `Mañana, ${text}`
  return text[0].toUpperCase() + text.slice(1)
}

export const formatVisit = (iso: string) => `${new Date(iso).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })}, ${formatTime(iso)}`

/** Visitas de reparaciones sin terminar, por orden de hora. */
export function openVisits(repairs: Repair[]) {
  return repairs.filter((r) => r.visitAt && r.status !== 'finalizada' && r.status !== 'entregada').sort((a, b) => a.visitAt!.localeCompare(b.visitAt!))
}
