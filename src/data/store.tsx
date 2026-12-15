import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Appliance, Client, CompanySettings, Repair, RepairStatus } from '../types'
import { uid } from '../lib/format'
import { mockAppliances, mockClients, mockCompany, mockRepairs } from './mock'

// Almacén de datos de la app.
// Fase 1: datos de prueba guardados en el navegador (modo demo).
// Fase 2: este mismo contrato (DataApi) se implementará contra Supabase,
// así las pantallas no tendrán que cambiar.

interface State {
  company: CompanySettings
  clients: Client[]
  appliances: Appliance[]
  repairs: Repair[]
}

export type NewClient = Omit<Client, 'id' | 'createdAt'>
export type NewAppliance = Omit<Appliance, 'id' | 'createdAt'>
export type NewRepair = Pick<Repair, 'clientId' | 'applianceId' | 'problem'> & Partial<Pick<Repair, 'internalNotes'>>

export interface DataApi extends State {
  addClient(data: NewClient): Client
  addAppliance(data: NewAppliance): Appliance
  addRepair(data: NewRepair): Repair
  updateRepair(id: string, patch: Partial<Omit<Repair, 'id' | 'reference'>>): void
  setRepairStatus(id: string, status: RepairStatus): void
  updateCompany(patch: Partial<CompanySettings>): void
  resetDemo(): void
}

const STORAGE_KEY = 'repara-demo-v1'

const initialState = (): State => ({
  company: mockCompany,
  clients: mockClients,
  appliances: mockAppliances,
  repairs: mockRepairs,
})

function load(): State {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as State
  } catch {
    /* almacenamiento no disponible: seguimos con los datos de prueba */
  }
  return initialState()
}

function nextReference(repairs: Repair[]) {
  const year = new Date().getFullYear()
  const prefix = `R-${year}-`
  const max = repairs
    .filter((r) => r.reference.startsWith(prefix))
    .reduce((m, r) => Math.max(m, Number(r.reference.slice(prefix.length)) || 0), 0)
  return `${prefix}${String(max + 1).padStart(4, '0')}`
}

const DataContext = createContext<DataApi | null>(null)

export function DataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(load)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      /* sin almacenamiento: los cambios duran hasta recargar */
    }
  }, [state])

  const addClient = useCallback((data: NewClient) => {
    const client: Client = { ...data, id: uid(), createdAt: new Date().toISOString() }
    setState((s) => ({ ...s, clients: [client, ...s.clients] }))
    return client
  }, [])

  const addAppliance = useCallback((data: NewAppliance) => {
    const appliance: Appliance = { ...data, id: uid(), createdAt: new Date().toISOString() }
    setState((s) => ({ ...s, appliances: [appliance, ...s.appliances] }))
    return appliance
  }, [])

  const addRepair = useCallback(
    (data: NewRepair) => {
      const repair: Repair = {
        ...data,
        id: uid(),
        reference: nextReference(state.repairs),
        createdAt: new Date().toISOString(),
        laborCost: 0,
        partsCost: 0,
        status: 'pendiente',
      }
      setState((s) => ({ ...s, repairs: [repair, ...s.repairs] }))
      return repair
    },
    [state.repairs],
  )

  const updateRepair = useCallback((id: string, patch: Partial<Omit<Repair, 'id' | 'reference'>>) => {
    setState((s) => ({ ...s, repairs: s.repairs.map((r) => (r.id === id ? { ...r, ...patch } : r)) }))
  }, [])

  const setRepairStatus = useCallback(
    (id: string, status: RepairStatus) => updateRepair(id, { status }),
    [updateRepair],
  )

  const updateCompany = useCallback((patch: Partial<CompanySettings>) => {
    setState((s) => ({ ...s, company: { ...s.company, ...patch } }))
  }, [])

  const resetDemo = useCallback(() => setState(initialState()), [])

  const api = useMemo<DataApi>(
    () => ({ ...state, addClient, addAppliance, addRepair, updateRepair, setRepairStatus, updateCompany, resetDemo }),
    [state, addClient, addAppliance, addRepair, updateRepair, setRepairStatus, updateCompany, resetDemo],
  )

  return <DataContext.Provider value={api}>{children}</DataContext.Provider>
}

// oxlint-disable-next-line react/only-export-components -- hook junto a su provider
export function useData() {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData debe usarse dentro de <DataProvider>')
  return ctx
}

/** Helpers de consulta reutilizables. */
// oxlint-disable-next-line react/only-export-components
export function useLookup() {
  const { clients, appliances } = useData()
  return useMemo(() => {
    const clientById = new Map(clients.map((c) => [c.id, c]))
    const applianceById = new Map(appliances.map((a) => [a.id, a]))
    return {
      client: (id: string) => clientById.get(id),
      appliance: (id: string) => applianceById.get(id),
      applianceLabel: (id: string) => {
        const a = applianceById.get(id)
        return a ? `${a.type} ${a.brand}` : 'Electrodoméstico'
      },
    }
  }, [clients, appliances])
}
