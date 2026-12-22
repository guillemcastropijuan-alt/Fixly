import { Link } from 'react-router-dom'
import type { Quote, QuoteStatus } from '../types'
import { useLookup } from '../data/api'
import { formatMoney, formatShortDate } from '../lib/format'
import { QUOTE_STATUS_LABEL, QUOTE_STATUS_STYLE, quoteTotals } from '../lib/quotes'
import { Icon } from './Icon'

export function QuoteStatusBadge({ status }: { status: QuoteStatus }) {
  const s = QUOTE_STATUS_STYLE[status]
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${s.badge}`}>
      <span className={`size-1.5 rounded-full ${s.dot}`} />
      {QUOTE_STATUS_LABEL[status]}
    </span>
  )
}

/** Fila de presupuesto para listados. */
export function QuoteRow({ quote, showClient = true }: { quote: Quote; showClient?: boolean }) {
  const { client } = useLookup()
  const { total } = quoteTotals(quote)
  const subtitle = quote.description || quote.items.map((i) => i.concept).join(', ') || 'Sin conceptos'
  return (
    <Link to={`/presupuestos/${quote.id}`} className="block px-4 py-3 active:bg-slate-50">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate font-medium text-slate-900">{showClient ? client(quote.clientId)?.name ?? 'Cliente' : quote.reference}</div>
          <div className="truncate text-sm text-slate-500">{subtitle}</div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <span className="font-semibold tabular-nums">{formatMoney(total)}</span>
          <Icon name="chevronRight" className="size-5 text-slate-300" />
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <QuoteStatusBadge status={quote.status} />
        <span className="text-xs text-slate-400">
          {showClient ? `${quote.reference} · ` : ''}
          {formatShortDate(quote.createdAt)}
        </span>
      </div>
    </Link>
  )
}
