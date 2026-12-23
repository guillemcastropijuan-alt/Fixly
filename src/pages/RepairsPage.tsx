import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { Repair, RepairStatus } from '../types'
import { useData, useLookup } from '../data/api'
import { IN_PROGRESS } from '../lib/status'
import { formatMoney, matches } from '../lib/format'
import { isUnpaid, sumTotals } from '../lib/payments'
import { useSearch } from '../hooks/useSearch'
import { LongList } from '../components/LongList'
import { RepairRow } from '../components/RepairRow'
import { EmptyState, Fab, PageHeader, SearchInput, Section } from '../components/ui'

const FILTERS: { id: string; label: string; statuses?: RepairStatus[]; unpaid?: boolean }[] = [
  { id: 'abiertas', label: 'Abiertas', statuses: ['pendiente', ...IN_PROGRESS] },
  { id: 'pendientes', label: 'Pendientes', statuses: ['pendiente'] },
  { id: 'en-curso', label: 'En curso', statuses: IN_PROGRESS },
  { id: 'piezas', label: 'Esperando piezas', statuses: ['esperando_piezas'] },
  { id: 'por-cobrar', label: 'Por cobrar', unpaid: true },
  { id: 'finalizadas', label: 'Finalizadas', statuses: ['finalizada'] },
  { id: 'entregadas', label: 'Entregadas', statuses: ['entregada'] },
  { id: 'todas', label: 'Todas' },
]

const showChip = (el: HTMLButtonElement | null) => el?.scrollIntoView({ block: 'nearest', inline: 'center' })

export function RepairsPage() {
  const { repairs, company, hasPayments } = useData()
  const { client, appliance } = useLookup()
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useSearch()
  const filterId = params.get('filtro') ?? 'abiertas'
  const filter = FILTERS.find((f) => f.id === filterId) ?? FILTERS[0]

  // Al buscar se mira en todos los estados: primero los del filtro y debajo el resto
  const { list, others } = useMemo(() => {
    const inFilter = (r: Repair) => (filter.unpaid ? isUnpaid(r) : !filter.statuses || filter.statuses.includes(r.status))
    const found = repairs
      .filter((r) => {
        const a = appliance(r.applianceId)
        const c = client(r.clientId)
        return matches(query, r.reference, r.problem, c?.name, c?.phone, a?.type, a?.brand, a?.model, a?.serialNumber)
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    return { list: found.filter(inFilter), others: query.trim() ? found.filter((r) => !inFilter(r)) : [] }
  }, [repairs, filter, query, client, appliance])

  return (
    <>
      <PageHeader title="Reparaciones" />
      <div className="px-4 md:px-0">
        <SearchInput value={query} onChange={setQuery} placeholder="Buscar por cliente, equipo o nº" />
        <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
          {FILTERS.filter((f) => hasPayments || !f.unpaid).map((f) => (
            <button
              key={f.id}
              ref={f.id === filter.id ? showChip : undefined}
              onClick={() => setParams({ ...(f.id === 'abiertas' ? {} : { filtro: f.id }), ...(query ? { q: query } : {}) }, { replace: true })}
              className={`h-10 shrink-0 rounded-full px-4 text-sm font-semibold ${
                f.id === filter.id ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="mt-4">
          {filter.unpaid && list.length > 0 && (
            <p className="mb-3 px-1 text-slate-600">
              Te deben <b className="text-slate-900">{formatMoney(sumTotals(list, company.defaultVat ?? 21))}</b> con IVA
            </p>
          )}
          {list.length > 0 && <LongList key={filter.id + query} items={list} row={(r) => <RepairRow key={r.id} repair={r} showParts={filter.id === 'piezas'} />} />}
          {!list.length && !others.length && (
            <EmptyState icon="wrench" title={filter.unpaid && !query ? 'Todo cobrado' : 'No hay reparaciones'} text={query ? 'Prueba con otra búsqueda.' : filter.unpaid ? 'Aquí salen las terminadas que aún no has cobrado.' : 'Ninguna en este estado.'} />
          )}
          {others.length > 0 && (
            <Section title={`En otros estados (${others.length})`}>
              <LongList key={filter.id + query} items={others} row={(r) => <RepairRow key={r.id} repair={r} />} />
            </Section>
          )}
        </div>
      </div>
      <Fab to="/reparaciones/nueva" label="Nueva" />
    </>
  )
}
