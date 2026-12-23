import { createContext, useContext, useMemo } from 'react'
import type { ImportBatch } from '../lib/transfer/buildImport'
import type { Appliance, Attachment, Client, CompanySettings, Quote, Repair, RepairStatus } from '../types'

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
  /** false si a la base de datos aún le falta la migración de la agenda. */
  hasAgenda: boolean
  /** false si falta la migración del logo y el color. */
  hasBranding: boolean
  /** false si falta la migración de los cobros. */
  hasPayments: boolean
  /** Cambios guardados en el móvil que aún no se han subido. */
  pending: number
  /** Cambios que el servidor ha rechazado. */
  failed: number
  retryFailed?(): Promise<void>
  discardFailed?(): Promise<void>
  company: CompanySettings
  clients: Client[]
  appliances: Appliance[]
  repairs: Repair[]
  quotes: Quote[]
  addClient(data: NewClient): Promise<Client>
  updateClient(id: string, data: NewClient): Promise<void>
  /** Borra el cliente con sus equipos, reparaciones y presupuestos. */
  deleteClient(id: string): Promise<void>
  addAppliance(data: NewAppliance): Promise<Appliance>
  updateAppliance(id: string, data: Omit<NewAppliance, 'clientId'>): Promise<void>
  /** Borra el equipo con sus reparaciones. */
  deleteAppliance(id: string): Promise<void>
  addRepair(data: NewRepair): Promise<Repair>
  updateRepair(id: string, patch: RepairPatch): Promise<void>
  setRepairStatus(id: string, status: RepairStatus): Promise<void>
  deleteRepair(id: string): Promise<void>
  updateCompany(patch: Partial<CompanySettings>): Promise<void>
  addQuote(data: NewQuote): Promise<Quote>
  updateQuote(id: string, patch: QuotePatch): Promise<void>
  deleteQuote(id: string): Promise<void>
  /** Fotos y firma de una reparación. */
  listAttachments(repairId: string): Promise<Attachment[]>
  addAttachment(repairId: string, file: Blob, fileName: string): Promise<Attachment>
  deleteAttachment(attachment: Attachment): Promise<void>
  /** Guarda de golpe lo importado de un archivo. Si algo falla, no deja nada a medias. */
  importBatch(batch: ImportBatch, onProgress?: (done: number, total: number) => void): Promise<void>
  /** Quita exactamente lo que creó una importación. */
  undoImport(batch: ImportBatch): Promise<void>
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
