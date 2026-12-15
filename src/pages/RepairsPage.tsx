import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { RepairStatus } from '../types'
import { useData, useLookup } from '../data/store'
import { IN_PROGRESS } from '../lib/status'
import { matches } from '../lib/format'
import { RepairRow } from '../components/RepairRow'
import { EmptyState, Fab, List, PageHeader, SearchInput } from '../components/ui'

const FILTERS: { id: string; label: string; statuses?: RepairStatus[] }[] = [
  { id: 'abiertas', label: 'Abiertas', statuses: ['pendiente', ...IN_PROGRESS] },
  { id: 'pendientes', label: 'Pendientes', statuses: ['pendiente'] },
  { id: 'en-curso', label: 'En curso', statuses: IN_PROGRESS },
  { id: 'finalizadas', label: 'Finalizadas', statuses: ['finalizada'] },
  { id: 'entregadas', label: 'Entregadas', statuses: ['entregada'] },
  { id: 'todas', label: 'Todas' },
]

export function RepairsPage() {
  const { repairs } = useData()
  const { client, appliance } = useLookup()
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const filterId = params.get('filtro') ?? 'abiertas'
  const filter = FILTERS.find((f) => f.id === filterId) ?? FILTERS[0]

  const list = useMemo(
    () =>
      repairs
        .filter((r) => !filter.statuses || filter.statuses.includes(r.status))
        .filter((r) => {
          const a = appliance(r.applianceId)
          return matches(query, r.reference, r.problem, client(r.clientId)?.name, a?.type, a?.brand, a?.model)
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [repairs, filter, query, client, appliance],
  )

  return (
    <>
      <PageHeader title="Reparaciones" />
      <div className="px-4 md:px-0">
        <SearchInput value={query} onChange={setQuery} placeholder="Buscar por cliente, equipo o nº" />
        <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setParams(f.id === 'abiertas' ? {} : { filtro: f.id }, { replace: true })}
              className={`h-10 shrink-0 rounded-full px-4 text-sm font-semibold ${
                f.id === filter.id ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="mt-4">
          {list.length ? (
            <List>
              {list.map((r) => (
                <RepairRow key={r.id} repair={r} />
              ))}
            </List>
          ) : (
            <EmptyState icon="wrench" title="No hay reparaciones" text={query ? 'Prueba con otra búsqueda.' : 'Ninguna en este estado.'} />
          )}
        </div>
      </div>
      <Fab to="/reparaciones/nueva" label="Nueva" />
    </>
  )
}
