// Tipos de dominio. Coinciden con las tablas de supabase/migrations.

export type RepairStatus =
  | 'pendiente'
  | 'en_revision'
  | 'esperando_piezas'
  | 'en_reparacion'
  | 'finalizada'
  | 'entregada'

export interface Client {
  id: string
  name: string
  phone: string
  email?: string
  address: string
  postalCode: string
  city: string
  notes?: string
  createdAt: string
}

export interface Appliance {
  id: string
  clientId: string
  type: string
  brand: string
  model: string
  serialNumber?: string
  purchaseDate?: string
  notes?: string
  createdAt: string
}

export interface Repair {
  id: string
  reference: string
  clientId: string
  applianceId: string
  createdAt: string
  problem: string
  diagnosis?: string
  workDone?: string
  parts?: string
  laborCost: number
  partsCost: number
  status: RepairStatus
  internalNotes?: string
  /** Día y hora de la visita (ISO). Vacío = sin cita. */
  visitAt?: string
  /** Cuándo se entregó (ISO); cuenta para la garantía. */
  deliveredAt?: string
  /** Cuándo se cobró (ISO). Vacío = sin cobrar. */
  paidAt?: string
}

export interface CompanySettings {
  name: string
  taxId: string
  phone: string
  email: string
  address: string
  defaultVat: number
  /** PNG reducido, como data URL. */
  logo?: string
  /** Color de los documentos, #rrggbb. */
  brandColor?: string
}

export type QuoteStatus = 'borrador' | 'enviado' | 'aceptado' | 'rechazado'
export type QuoteItemKind = 'mano_obra' | 'pieza' | 'otro'

export interface QuoteItem {
  id: string
  kind: QuoteItemKind
  concept: string
  quantity: number
  unitPrice: number
}

export interface Quote {
  id: string
  reference: string
  clientId: string
  repairId?: string
  description: string
  vatRate: number
  status: QuoteStatus
  issuedOn: string // AAAA-MM-DD
  items: QuoteItem[]
  createdAt: string
}

/** Foto o documento adjunto a una reparación. */
export interface Attachment {
  id: string
  repairId: string
  fileName: string
  mimeType?: string
  /** Dirección temporal para verla (enlace firmado o local). */
  url: string
  storagePath?: string
  createdAt: string
}

/** Nombre reservado para la firma del cliente. */
export const SIGNATURE_FILE = 'firma-cliente.png'
