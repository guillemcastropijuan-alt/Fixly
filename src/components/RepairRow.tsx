import type { Repair } from '../types'
import { isUnpaid } from '../lib/payments'
import { useData, useLookup } from '../data/api'
import { formatShortDate } from '../lib/format'
import { StatusBadge } from './Status'
import { Icon } from './Icon'
import { Link } from 'react-router-dom'

/** Fila de reparación usada en inicio, listados y fichas. */
export function RepairRow({ repair, showClient = true, showParts = false }: { repair: Repair; showClient?: boolean; showParts?: boolean }) {
  const { client, applianceLabel } = useLookup()
  const { hasPayments } = useData()
  const c = client(repair.clientId)
  return (
    <Link to={`/reparaciones/${repair.id}`} className="block px-4 py-3 active:bg-slate-50">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate font-medium text-slate-900">
            {showClient ? c?.name ?? 'Cliente' : applianceLabel(repair.applianceId)}
          </div>
          <div className="truncate text-sm text-slate-500">
            {showClient ? `${applianceLabel(repair.applianceId)} · ` : ''}
            {(showParts && repair.parts) || repair.problem}
          </div>
        </div>
        <Icon name="chevronRight" className="mt-0.5 size-5 shrink-0 text-slate-300" />
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="flex min-w-0 flex-wrap items-center gap-1.5">
          <StatusBadge status={repair.status} />
          {hasPayments && isUnpaid(repair) && <span className="shrink-0 rounded-full bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200 ring-inset">Por cobrar</span>}
        </span>
        <span className="shrink-0 text-xs text-slate-500">
          {repair.reference} · {formatShortDate(repair.createdAt)}
        </span>
      </div>
    </Link>
  )
}
