import { useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useData } from '../data/api'
import { emptyClient, emptyAppliance } from '../lib/defaults'
import { matches } from '../lib/format'
import { Icon } from '../components/Icon'
import { Button, Card, PageHeader, SearchInput, TextArea } from '../components/ui'
import { ClientForm } from '../components/ClientForm'
import { ApplianceForm } from '../components/ApplianceForm'

/**
 * Nueva reparación en una sola pantalla y 3 pasos:
 * 1) cliente (buscar o crear)  2) electrodoméstico (elegir o crear)  3) problema.
 */
export function NewRepairPage() {
  const { clients, appliances, addClient, addAppliance, addRepair } = useData()
  const navigate = useNavigate()
  const [params] = useSearchParams()

  const [clientId, setClientId] = useState(params.get('cliente') ?? '')
  const [applianceId, setApplianceId] = useState(params.get('equipo') ?? '')
  const [query, setQuery] = useState('')
  const [newClient, setNewClient] = useState<typeof emptyClient | null>(null)
  const [newAppliance, setNewAppliance] = useState<typeof emptyAppliance | null>(null)
  // Lo escrito en "nuevo" se guarda aunque se cambie a "elegir existente", para no perderlo
  const clientDraft = useRef<typeof emptyClient | null>(null)
  const applianceDraft = useRef<typeof emptyAppliance | null>(null)
  const closeNewClient = () => {
    clientDraft.current = newClient
    setNewClient(null)
  }
  const closeNewAppliance = () => {
    applianceDraft.current = newAppliance
    setNewAppliance(null)
  }
  const [problem, setProblem] = useState('')
  const [saving, setSaving] = useState(false)

  const client = clients.find((c) => c.id === clientId)
  const clientAppliances = appliances.filter((a) => a.clientId === clientId)
  const appliance = appliances.find((a) => a.id === applianceId)

  const results = useMemo(
    () => (query.trim() ? clients.filter((c) => matches(query, c.name, c.phone, c.address, c.city)).slice(0, 6) : []),
    [clients, query],
  )

  const clientReady = Boolean(client) || Boolean(newClient?.name.trim() && newClient.phone.trim())
  const applianceReady = Boolean(appliance) || Boolean(newAppliance?.type.trim() && newAppliance.brand.trim())
  const canSave = clientReady && applianceReady && problem.trim().length > 0

  async function submit() {
    if (!canSave || saving) return
    setSaving(true)
    try {
      // Si algo falla a mitad, lo ya creado queda seleccionado para no duplicarlo al reintentar.
      const cId = client ? client.id : (await addClient(newClient!)).id
      if (!client) { setClientId(cId); setNewClient(null) }
      const aId = appliance ? appliance.id : (await addAppliance({ ...newAppliance!, clientId: cId })).id
      if (!appliance) { setApplianceId(aId); setNewAppliance(null) }
      const repair = await addRepair({ clientId: cId, applianceId: aId, problem: problem.trim() })
      navigate(`/reparaciones/${repair.id}`, { replace: true })
    } catch {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader title="Nueva reparación" back />
      <div className="space-y-4 px-4 pb-24 md:px-0">
        {/* 1. Cliente */}
        <Step n={1} title="Cliente" done={clientReady}>
          {client ? (
            <Selected
              title={client.name}
              detail={[client.phone, client.city].filter(Boolean).join(' · ')}
              onClear={() => {
                setClientId('')
                setApplianceId('')
              }}
            />
          ) : newClient ? (
            <>
              <ClientForm value={newClient} onChange={setNewClient} compact />
              <div className="mt-2 text-center">
                <button type="button" onClick={closeNewClient} className="h-10 rounded-lg px-3 text-sm font-semibold text-brand active:bg-blue-50">
                  Buscar un cliente existente
                </button>
              </div>
            </>
          ) : (
            <>
              <SearchInput value={query} onChange={setQuery} placeholder="Nombre, teléfono o dirección" />
              {results.length > 0 && (
                <ul className="mt-2 divide-y divide-slate-100 overflow-hidden rounded-xl ring-1 ring-slate-200">
                  {results.map((c) => (
                    <li key={c.id}>
                      <button onClick={() => { setClientId(c.id); setQuery('') }} className="flex w-full flex-col items-start px-4 py-3 text-left active:bg-slate-50">
                        <span className="font-medium">{c.name}</span>
                        <span className="text-sm text-slate-500">{[c.phone, c.city].filter(Boolean).join(' · ')}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <Button variant="secondary" icon="plus" className="mt-3 w-full" onClick={() => setNewClient(clientDraft.current && !query.trim() ? clientDraft.current : { ...(clientDraft.current ?? emptyClient), name: query || clientDraft.current?.name || '' })}>
                Cliente nuevo
              </Button>
            </>
          )}
        </Step>

        {/* 2. Electrodoméstico */}
        {clientReady && (
          <Step n={2} title="Electrodoméstico" done={applianceReady}>
            {appliance ? (
              <Selected title={`${appliance.type} ${appliance.brand}`} detail={appliance.model} onClear={() => setApplianceId('')} />
            ) : newAppliance ? (
              <>
                <ApplianceForm value={newAppliance} onChange={setNewAppliance} compact />
                {clientAppliances.length > 0 && (
                  <div className="mt-2 text-center">
                    <button type="button" onClick={closeNewAppliance} className="h-10 rounded-lg px-3 text-sm font-semibold text-brand active:bg-blue-50">
                      Elegir uno de sus equipos
                    </button>
                  </div>
                )}
              </>
            ) : (
              <>
                {clientAppliances.length > 0 && (
                  <div className="grid gap-2">
                    {clientAppliances.map((a) => (
                      <button key={a.id} onClick={() => setApplianceId(a.id)} className="flex items-center gap-3 rounded-xl px-4 py-3 text-left ring-1 ring-slate-200 active:bg-slate-50">
                        <Icon name="appliance" className="size-5 text-slate-400" />
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium">{a.type} {a.brand}</span>
                          <span className="block truncate text-sm text-slate-500">{a.model}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                <Button variant="secondary" icon="plus" className="mt-3 w-full" onClick={() => setNewAppliance(applianceDraft.current ?? { ...emptyAppliance })}>
                  Electrodoméstico nuevo
                </Button>
              </>
            )}
          </Step>
        )}

        {/* 3. Problema */}
        {clientReady && applianceReady && (
          <Step n={3} title="¿Qué le pasa?" done={problem.trim().length > 0}>
            <TextArea rows={4} value={problem} onChange={(e) => setProblem(e.target.value)} placeholder="Ej.: no centrifuga y hace ruido al girar" />
          </Step>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t border-slate-200 bg-canvas/95 px-4 py-3 backdrop-blur md:static md:mx-auto md:max-w-3xl md:border-0 md:bg-transparent md:px-8">
        <Button className="h-14 w-full text-lg" disabled={!canSave || saving} onClick={submit} icon="check">
          {saving ? 'Guardando…' : 'Crear reparación'}
        </Button>
      </div>
    </>
  )
}

function Step({ n, title, done, children }: { n: number; title: string; done: boolean; children: React.ReactNode }) {
  return (
    <Card className="p-4">
      <div className="mb-3 flex items-center gap-2.5">
        <span className={`grid size-7 place-items-center rounded-full text-sm font-bold ${done ? 'bg-emerald-500 text-white' : 'bg-slate-900 text-white'}`}>
          {done ? <Icon name="check" className="size-4" /> : n}
        </span>
        <h2 className="font-semibold">{title}</h2>
      </div>
      {children}
    </Card>
  )
}

function Selected({ title, detail, onClear }: { title: string; detail?: string; onClear: () => void }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-slate-50 px-4 py-3">
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">{title}</div>
        {detail && <div className="truncate text-sm text-slate-500">{detail}</div>}
      </div>
      <button onClick={onClear} className="h-10 rounded-lg px-3 text-sm font-semibold text-brand active:bg-blue-50">
        Cambiar
      </button>
    </div>
  )
}

