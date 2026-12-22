import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Appliance, Client, CompanySettings, Quote, Repair, RepairStatus } from '../types'
import { uid } from '../lib/format'
import { mockAppliances, mockClients, mockCompany, mockQuotes, mockRepairs } from './mock'
import { DataContext, type DataApi, type NewAppliance, type NewClient, type NewQuote, type NewRepair, type QuotePatch, type RepairPatch } from './api'

// Modo demo: datos de prueba guardados en el navegador (sin Supabase).

interface State {
  company: CompanySettings
  clients: Client[]
  appliances: Appliance[]
  repairs: Repair[]
  quotes: Quote[]
}

const STORAGE_KEY = 'bolty-demo-v1'

const initialState = (): State => ({
  company: mockCompany,
  clients: mockClients,
  appliances: mockAppliances,
  repairs: mockRepairs,
  quotes: mockQuotes,
})

function load(): State {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const s = JSON.parse(raw) as State
      return { ...s, quotes: s.quotes ?? mockQuotes }
    }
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

export function DemoDataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(load)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      /* sin almacenamiento: los cambios duran hasta recargar */
    }
  }, [state])

  const addClient = useCallback(async (data: NewClient) => {
    const client: Client = { ...data, id: uid(), createdAt: new Date().toISOString() }
    setState((s) => ({ ...s, clients: [client, ...s.clients] }))
    return client
  }, [])

  const addAppliance = useCallback(async (data: NewAppliance) => {
    const appliance: Appliance = { ...data, id: uid(), createdAt: new Date().toISOString() }
    setState((s) => ({ ...s, appliances: [appliance, ...s.appliances] }))
    return appliance
  }, [])

  const addRepair = useCallback(
    async (data: NewRepair) => {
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

  const updateRepair = useCallback(async (id: string, patch: RepairPatch) => {
    setState((s) => ({ ...s, repairs: s.repairs.map((r) => (r.id === id ? { ...r, ...patch } : r)) }))
  }, [])

  const setRepairStatus = useCallback((id: string, status: RepairStatus) => updateRepair(id, { status }), [updateRepair])

  const updateCompany = useCallback(async (patch: Partial<CompanySettings>) => {
    setState((s) => ({ ...s, company: { ...s.company, ...patch } }))
  }, [])

  const addQuote = useCallback(
    async (data: NewQuote) => {
      const now = new Date().toISOString()
      const year = new Date().getFullYear()
      const prefix = `P-${year}-`
      const max = state.quotes.filter((q) => q.reference.startsWith(prefix)).reduce((m, q) => Math.max(m, Number(q.reference.slice(prefix.length)) || 0), 0)
      const quote: Quote = {
        id: uid(),
        reference: `${prefix}${String(max + 1).padStart(4, '0')}`,
        clientId: data.clientId,
        repairId: data.repairId,
        description: data.description ?? '',
        vatRate: data.vatRate ?? state.company.defaultVat,
        status: 'borrador',
        issuedOn: now.slice(0, 10),
        items: data.items ?? [],
        createdAt: now,
      }
      setState((s) => ({ ...s, quotes: [quote, ...s.quotes] }))
      return quote
    },
    [state.quotes, state.company.defaultVat],
  )

  const updateQuote = useCallback(async (id: string, patch: QuotePatch) => {
    setState((s) => ({ ...s, quotes: s.quotes.map((q) => (q.id === id ? { ...q, ...patch } : q)) }))
  }, [])

  const deleteQuote = useCallback(async (id: string) => {
    setState((s) => ({ ...s, quotes: s.quotes.filter((q) => q.id !== id) }))
  }, [])

  const resetDemo = useCallback(() => setState(initialState()), [])

  const api = useMemo<DataApi>(
    () => ({ mode: 'demo', ...state, addClient, addAppliance, addRepair, updateRepair, setRepairStatus, updateCompany, addQuote, updateQuote, deleteQuote, resetDemo }),
    [state, addClient, addAppliance, addRepair, updateRepair, setRepairStatus, updateCompany, addQuote, updateQuote, deleteQuote, resetDemo],
  )

  return <DataContext.Provider value={api}>{children}</DataContext.Provider>
}
