import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { QuoteStatus } from '../types'
import { useData, useLookup } from '../data/api'
import { matches } from '../lib/format'
import { QuoteRow } from '../components/QuoteRow'
import { EmptyState, Fab, List, PageHeader, SearchInput } from '../components/ui'

const FILTERS: { id: string; label: string; status?: QuoteStatus }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'borradores', label: 'Borradores', status: 'borrador' },
  { id: 'enviados', label: 'Enviados', status: 'enviado' },
  { id: 'aceptados', label: 'Aceptados', status: 'aceptado' },
  { id: 'rechazados', label: 'Rechazados', status: 'rechazado' },
]

export function QuotesPage() {
  const { quotes } = useData()
  const { client } = useLookup()
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const filter = FILTERS.find((f) => f.id === params.get('filtro')) ?? FILTERS[0]

  const list = useMemo(
    () =>
      quotes
        .filter((q) => !filter.status || q.status === filter.status)
        .filter((q) => matches(query, q.reference, q.description, client(q.clientId)?.name, ...q.items.map((i) => i.concept)))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [quotes, filter, query, client],
  )

  return (
    <>
      <PageHeader title="Presupuestos" back />
      <div className="px-4 md:px-0">
        <SearchInput value={query} onChange={setQuery} placeholder="Buscar por cliente, concepto o nº" />
        <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setParams(f.id === 'todos' ? {} : { filtro: f.id }, { replace: true })}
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
              {list.map((q) => (
                <QuoteRow key={q.id} quote={q} />
              ))}
            </List>
          ) : (
            <EmptyState icon="file" title="No hay presupuestos" text={query ? 'Prueba con otra búsqueda.' : 'Crea uno desde aquí o desde una reparación.'} />
          )}
        </div>
      </div>
      <Fab to="/presupuestos/nuevo" label="Nuevo" />
    </>
  )
}
