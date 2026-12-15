import { useMemo, useState } from 'react'
import { useData, useLookup } from '../data/store'
import { matches } from '../lib/format'
import { EmptyState, List, ListRow, PageHeader, SearchInput } from '../components/ui'
import { Icon } from '../components/Icon'

export function AppliancesPage() {
  const { appliances, repairs } = useData()
  const { client } = useLookup()
  const [query, setQuery] = useState('')

  const list = useMemo(
    () =>
      appliances
        .filter((a) => matches(query, a.type, a.brand, a.model, a.serialNumber, client(a.clientId)?.name))
        .sort((a, b) => a.type.localeCompare(b.type, 'es') || a.brand.localeCompare(b.brand, 'es')),
    [appliances, query, client],
  )
  const repairCount = useMemo(() => {
    const m = new Map<string, number>()
    for (const r of repairs) m.set(r.applianceId, (m.get(r.applianceId) ?? 0) + 1)
    return m
  }, [repairs])

  return (
    <>
      <PageHeader title="Electrodomésticos" subtitle={`${appliances.length} equipos`} />
      <div className="px-4 md:px-0">
        <SearchInput value={query} onChange={setQuery} placeholder="Tipo, marca, modelo o nº de serie" />
        <div className="mt-4">
          {list.length ? (
            <List>
              {list.map((a) => {
                const n = repairCount.get(a.id) ?? 0
                return (
                  <ListRow
                    key={a.id}
                    to={`/electrodomesticos/${a.id}`}
                    leading={<span className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-500"><Icon name="appliance" /></span>}
                    title={`${a.type} ${a.brand}`}
                    detail={`${a.model} · ${client(a.clientId)?.name ?? ''}`}
                    right={n ? <span className="text-xs font-medium text-slate-400">{n} rep.</span> : undefined}
                  />
                )
              })}
            </List>
          ) : (
            <EmptyState icon="appliance" title="Sin resultados" text="Los electrodomésticos se añaden desde la ficha del cliente o al crear una reparación." />
          )}
        </div>
      </div>
    </>
  )
}
