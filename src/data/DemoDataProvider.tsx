import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Appliance, Attachment, Client, CompanySettings, Quote, Repair, RepairStatus } from '../types'
import { uid } from '../lib/format'
import { deliveredAfter } from '../lib/warranty'
import type { ImportBatch } from '../lib/transfer/buildImport'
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

  const updateClient = useCallback(async (id: string, data: NewClient) => {
    setState((s) => ({ ...s, clients: s.clients.map((c) => (c.id === id ? { ...c, ...data } : c)) }))
  }, [])

  const deleteClient = useCallback(async (id: string) => {
    setState((s) => ({
      ...s,
      clients: s.clients.filter((c) => c.id !== id),
      appliances: s.appliances.filter((a) => a.clientId !== id),
      repairs: s.repairs.filter((r) => r.clientId !== id),
      quotes: s.quotes.filter((q) => q.clientId !== id),
    }))
  }, [])

  const updateAppliance = useCallback(async (id: string, data: Omit<NewAppliance, 'clientId'>) => {
    setState((s) => ({ ...s, appliances: s.appliances.map((a) => (a.id === id ? { ...a, ...data } : a)) }))
  }, [])

  const deleteAppliance = useCallback(async (id: string) => {
    setState((s) => {
      const gone = new Set(s.repairs.filter((r) => r.applianceId === id).map((r) => r.id))
      return {
        ...s,
        appliances: s.appliances.filter((a) => a.id !== id),
        repairs: s.repairs.filter((r) => !gone.has(r.id)),
        quotes: s.quotes.map((q) => (q.repairId && gone.has(q.repairId) ? { ...q, repairId: undefined } : q)),
      }
    })
  }, [])

  const deleteRepair = useCallback(async (id: string) => {
    setState((s) => ({
      ...s,
      repairs: s.repairs.filter((r) => r.id !== id),
      quotes: s.quotes.map((q) => (q.repairId === id ? { ...q, repairId: undefined } : q)),
    }))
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
    setState((s) => ({ ...s, repairs: s.repairs.map((r) => (r.id === id ? { ...r, ...patch, ...(patch.status && patch.status !== r.status ? { deliveredAt: deliveredAfter(patch.status) } : {}) } : r)) }))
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

  // En modo demo las fotos viven solo en memoria (se pierden al recargar).
  const files = useRef(new Map<string, Attachment[]>())
  const listAttachments = useCallback(async (repairId: string) => [...(files.current.get(repairId) ?? [])], [])
  const addAttachment = useCallback(async (repairId: string, file: Blob, fileName: string) => {
    const att: Attachment = { id: uid(), repairId, fileName, mimeType: file.type, url: URL.createObjectURL(file), createdAt: new Date().toISOString() }
    files.current.set(repairId, [...(files.current.get(repairId) ?? []), att])
    return att
  }, [])
  const deleteAttachment = useCallback(async (att: Attachment) => {
    files.current.set(att.repairId, (files.current.get(att.repairId) ?? []).filter((a) => a.id !== att.id))
  }, [])

  const importBatch = useCallback(async (batch: ImportBatch, onProgress?: (done: number, total: number) => void) => {
    setState((s) => {
      const repairs = [...s.repairs]
      for (const r of batch.repairs) repairs.unshift({ ...r, reference: nextReference(repairs) })
      return { ...s, clients: [...batch.clients, ...s.clients], appliances: [...batch.appliances, ...s.appliances], repairs }
    })
    const total = batch.clients.length + batch.appliances.length + batch.repairs.length
    onProgress?.(total, total)
  }, [])

  const undoImport = useCallback(async (batch: ImportBatch) => {
    const gone = new Set([...batch.clients, ...batch.appliances, ...batch.repairs].map((x) => x.id))
    setState((s) => ({
      ...s,
      clients: s.clients.filter((c) => !gone.has(c.id)),
      appliances: s.appliances.filter((a) => !gone.has(a.id)),
      repairs: s.repairs.filter((r) => !gone.has(r.id)),
    }))
  }, [])

  const resetDemo = useCallback(() => setState(initialState()), [])

  const api = useMemo<DataApi>(
    () => ({ mode: 'demo', hasAgenda: true, hasBranding: true, hasPayments: true, pending: 0, failed: 0, ...state, addClient, updateClient, deleteClient, addAppliance, updateAppliance, deleteAppliance, addRepair, updateRepair, setRepairStatus, deleteRepair, updateCompany, addQuote, updateQuote, deleteQuote, listAttachments, addAttachment, deleteAttachment, importBatch, undoImport, resetDemo }),
    [state, addClient, updateClient, deleteClient, addAppliance, updateAppliance, deleteAppliance, addRepair, updateRepair, setRepairStatus, deleteRepair, updateCompany, addQuote, updateQuote, deleteQuote, listAttachments, addAttachment, deleteAttachment, importBatch, undoImport, resetDemo],
  )

  return <DataContext.Provider value={api}>{children}</DataContext.Provider>
}
