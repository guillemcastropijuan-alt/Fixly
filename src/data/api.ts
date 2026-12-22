import { createContext, useContext, useMemo } from 'react'
import type { Appliance, Client, CompanySettings, Quote, Repair, RepairStatus } from '../types'

// Contrato común de datos. Lo implementan dos proveedores:
//  - DemoDataProvider: datos de prueba en el navegador (sin Supabase).
//  - SupabaseDataProvider: datos reales de la empresa del usuario.
// Las pantallas solo usan este contrato y no saben de dónde salen los datos.

export type NewClient = Omit<Client, 'id' | 'createdAt'>
export type NewAppliance = Omit<Appliance, 'id' | 'createdAt'>
export type NewRepair = Pick<Repair, 'clientId' | 'applianceId' | 'problem'> & Partial<Pick<Repair, 'internalNotes'>>
export type RepairPatch = Partial<Omit<Repair, 'id' | 'reference' | 'createdAt'>>
export type NewQuote = Pick<Quote, 'clientId'> & Partial<Pick<Quote, 'repairId' | 'description' | 'items' | 'vatRate'>>
export type QuotePatch = Partial<Omit<Quote, 'id' | 'reference' | 'createdAt' | 'clientId'>>

export interface DataApi {
  mode: 'demo' | 'cloud'
  company: CompanySettings
  clients: Client[]
  appliances: Appliance[]
  repairs: Repair[]
  quotes: Quote[]
  addClient(data: NewClient): Promise<Client>
  addAppliance(data: NewAppliance): Promise<Appliance>
  addRepair(data: NewRepair): Promise<Repair>
  updateRepair(id: string, patch: RepairPatch): Promise<void>
  setRepairStatus(id: string, status: RepairStatus): Promise<void>
  updateCompany(patch: Partial<CompanySettings>): Promise<void>
  addQuote(data: NewQuote): Promise<Quote>
  updateQuote(id: string, patch: QuotePatch): Promise<void>
  deleteQuote(id: string): Promise<void>
  /** Solo en modo demo. */
  resetDemo?(): void
  /** Solo en modo nube. */
  userEmail?: string
  signOut?(): Promise<void>
}

export const DataContext = createContext<DataApi | null>(null)

export function useData() {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData debe usarse dentro de un proveedor de datos')
  return ctx
}

/** Búsquedas por id reutilizables. */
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
