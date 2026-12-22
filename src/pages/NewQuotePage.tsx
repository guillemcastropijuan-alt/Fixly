import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import type { QuoteItem } from '../types'
import { useData } from '../data/api'
import { matches, uid } from '../lib/format'
import { FullScreenMessage } from '../components/FullScreenMessage'
import { Card, PageHeader, SearchInput } from '../components/ui'

/**
 * Crea un presupuesto en borrador y abre el editor.
 * - Desde una reparación (?reparacion=id): ya sabe cliente y equipo.
 * - Desde un cliente (?cliente=id): ya sabe el cliente.
 * - Sin nada: primero se elige el cliente.
 */
export function NewQuotePage() {
  const { clients, repairs, addQuote } = useData()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const repair = repairs.find((r) => r.id === params.get('reparacion'))
  const presetClient = repair?.clientId ?? clients.find((c) => c.id === params.get('cliente'))?.id
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const started = useRef(false)

  async function create(clientId: string) {
    if (started.current) return
    started.current = true
    try {
      // Desde una reparación, el presupuesto arranca con sus importes como punto de partida
      const items: QuoteItem[] = []
      if (repair?.partsCost) items.push({ id: uid(), kind: 'pieza', concept: repair.parts || 'Piezas', quantity: 1, unitPrice: repair.partsCost })
      if (repair?.laborCost) items.push({ id: uid(), kind: 'mano_obra', concept: 'Mano de obra', quantity: 1, unitPrice: repair.laborCost })
      const q = await addQuote({ clientId, repairId: repair?.id, description: repair?.diagnosis || repair?.problem || '', items })
      navigate(`/presupuestos/${q.id}`, { replace: true })
    } catch {
      started.current = false
      setError('No se ha podido crear el presupuesto.')
    }
  }

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- crea el presupuesto al llegar con cliente ya elegido
    if (presetClient) create(presetClient)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetClient])

  const results = useMemo(
    () => clients.filter((c) => matches(query, c.name, c.phone, c.address, c.city)).sort((a, b) => a.name.localeCompare(b.name, 'es')).slice(0, 30),
    [clients, query],
  )

  if (presetClient && !error) return <FullScreenMessage loading title="Creando presupuesto…" />

  return (
    <>
      <PageHeader title="Nuevo presupuesto" subtitle="¿Para qué cliente?" back />
      <div className="px-4 md:px-0">
        {error && <p className="mb-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        <SearchInput value={query} onChange={setQuery} placeholder="Nombre, teléfono o dirección" />
        <Card className="mt-3 divide-y divide-slate-100 overflow-hidden">
          {results.map((c) => (
            <button key={c.id} onClick={() => create(c.id)} className="flex w-full flex-col items-start px-4 py-3 text-left active:bg-slate-50">
              <span className="font-medium">{c.name}</span>
              <span className="text-sm text-slate-500">
                {[c.phone, c.city].filter(Boolean).join(' · ')}
              </span>
            </button>
          ))}
          {!results.length && <p className="px-4 py-6 text-center text-slate-500">No hay clientes con ese nombre. Créalo antes en Clientes.</p>}
        </Card>
      </div>
    </>
  )
}
