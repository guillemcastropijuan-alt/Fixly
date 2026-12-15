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
}

export interface CompanySettings {
  name: string
  taxId: string
  phone: string
  email: string
  address: string
  defaultVat: number
}
