import type { Repair } from '../types'
import { useLookup } from '../data/store'
import { formatShortDate } from '../lib/format'
import { StatusBadge } from './Status'
import { Icon } from './Icon'
import { Link } from 'react-router-dom'

/** Fila de reparación usada en inicio, listados y fichas. */
export function RepairRow({ repair, showClient = true }: { repair: Repair; showClient?: boolean }) {
  const { client, applianceLabel } = useLookup()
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
            {repair.problem}
          </div>
        </div>
        <Icon name="chevronRight" className="mt-0.5 size-5 shrink-0 text-slate-300" />
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <StatusBadge status={repair.status} />
        <span className="text-xs text-slate-400">
          {repair.reference} · {formatShortDate(repair.createdAt)}
        </span>
      </div>
    </Link>
  )
}
