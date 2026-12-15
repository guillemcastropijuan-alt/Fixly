import type { RepairStatus } from '../types'

export const STATUSES: RepairStatus[] = [
  'pendiente',
  'en_revision',
  'esperando_piezas',
  'en_reparacion',
  'finalizada',
  'entregada',
]

export const STATUS_LABEL: Record<RepairStatus, string> = {
  pendiente: 'Pendiente',
  en_revision: 'En revisión',
  esperando_piezas: 'Esperando piezas',
  en_reparacion: 'En reparación',
  finalizada: 'Finalizada',
  entregada: 'Entregada',
}

/** Clases de color para cada estado (fondo suave + texto + punto). */
export const STATUS_STYLE: Record<RepairStatus, { badge: string; dot: string }> = {
  pendiente: { badge: 'bg-amber-50 text-amber-800 ring-amber-200', dot: 'bg-amber-500' },
  en_revision: { badge: 'bg-sky-50 text-sky-800 ring-sky-200', dot: 'bg-sky-500' },
  esperando_piezas: { badge: 'bg-orange-50 text-orange-800 ring-orange-200', dot: 'bg-orange-500' },
  en_reparacion: { badge: 'bg-indigo-50 text-indigo-800 ring-indigo-200', dot: 'bg-indigo-500' },
  finalizada: { badge: 'bg-emerald-50 text-emerald-800 ring-emerald-200', dot: 'bg-emerald-500' },
  entregada: { badge: 'bg-slate-100 text-slate-600 ring-slate-200', dot: 'bg-slate-400' },
}

export const IN_PROGRESS: RepairStatus[] = ['en_revision', 'esperando_piezas', 'en_reparacion']
export const OPEN: RepairStatus[] = ['pendiente', ...IN_PROGRESS]
