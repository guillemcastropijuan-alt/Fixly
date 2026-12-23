import { useMemo } from 'react'
import { LongList } from '../components/LongList'
import { useSearch } from '../hooks/useSearch'
import { useData } from '../data/api'
import { matches } from '../lib/format'
import { OPEN } from '../lib/status'
import { EmptyState, Fab, LinkButton, ListRow, PageHeader, SearchInput } from '../components/ui'

function initials(name: string) {
  return name.split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase()
}

export function ClientsPage() {
  const { clients, repairs } = useData()
  const [query, setQuery] = useSearch()

  const list = useMemo(
    () =>
      clients
        .filter((c) => matches(query, c.name, c.phone, c.address, c.city, c.email))
        .sort((a, b) => a.name.localeCompare(b.name, 'es')),
    [clients, query],
  )
  const openByClient = useMemo(() => {
    const m = new Map<string, number>()
    for (const r of repairs) if (OPEN.includes(r.status)) m.set(r.clientId, (m.get(r.clientId) ?? 0) + 1)
    return m
  }, [repairs])

  return (
    <>
      <PageHeader title="Clientes" subtitle={`${clients.length} clientes`} />
      <div className="px-4 md:px-0">
        <SearchInput value={query} onChange={setQuery} placeholder="Nombre, teléfono o dirección" />
        <div className="mt-4">
          {list.length ? (
            <LongList
              items={list}
              row={(c) => {
                const open = openByClient.get(c.id)
                return (
                  <ListRow
                    key={c.id}
                    to={`/clientes/${c.id}`}
                    leading={<span className="grid size-10 shrink-0 place-items-center rounded-full bg-blue-50 text-sm font-bold text-brand">{initials(c.name)}</span>}
                    title={c.name}
                    detail={[c.phone, c.city].filter(Boolean).join(' · ')}
                    right={open ? <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">{open} abierta{open > 1 ? 's' : ''}</span> : undefined}
                  />
                )
              }}
            />
          ) : (
            clients.length ? (
              <EmptyState icon="users" title="Sin resultados" text="Prueba con otro nombre o teléfono." />
            ) : (
              <>
                <EmptyState icon="users" title="Todavía no hay clientes" text="Crea el primero o tráelos de la app que usabas antes." />
                <LinkButton to="/ajustes/importar" icon="upload" variant="secondary" className="w-full">
                  Traer clientes de otra app
                </LinkButton>
              </>
            )
          )}
        </div>
      </div>
      <Fab to="/clientes/nuevo" label="Cliente" />
    </>
  )
}
