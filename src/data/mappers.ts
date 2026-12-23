import type { Appliance, Client, CompanySettings, Quote, QuoteItem, QuoteItemKind, QuoteStatus, Repair, RepairStatus } from '../types'
import type { NewAppliance, NewClient, QuotePatch, RepairPatch } from './api'

// Conversión entre las filas de la base de datos (snake_case) y los tipos de la app.

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>

const opt = (v: unknown) => (v === null || v === undefined || v === '' ? undefined : String(v))
const nul = (v: string | undefined) => (v === undefined || v.trim() === '' ? null : v)

export const toCompany = (r: Row): CompanySettings => ({
  name: r.name ?? '',
  taxId: r.tax_id ?? '',
  phone: r.phone ?? '',
  email: r.email ?? '',
  address: r.address ?? '',
  defaultVat: Number(r.default_vat ?? 21),
  logo: opt(r.logo),
  brandColor: opt(r.brand_color),
})

export const fromCompany = (c: Partial<CompanySettings>): Row => {
  const row: Row = {}
  if (c.name !== undefined) row.name = c.name
  if (c.taxId !== undefined) row.tax_id = nul(c.taxId)
  if (c.phone !== undefined) row.phone = nul(c.phone)
  if (c.email !== undefined) row.email = nul(c.email)
  if (c.address !== undefined) row.address = nul(c.address)
  if ('logo' in c) row.logo = c.logo || null
  if ('brandColor' in c) row.brand_color = c.brandColor || null
  if (c.defaultVat !== undefined) row.default_vat = Number(c.defaultVat) || 0
  return row
}

export const toClient = (r: Row): Client => ({
  id: r.id,
  name: r.name,
  phone: r.phone ?? '',
  email: opt(r.email),
  address: r.address ?? '',
  postalCode: r.postal_code ?? '',
  city: r.city ?? '',
  notes: opt(r.notes),
  createdAt: r.created_at,
})

export const fromClient = (c: NewClient, companyId: string): Row => ({
  company_id: companyId,
  name: c.name.trim(),
  phone: c.phone.trim(),
  email: nul(c.email ?? ''),
  address: c.address.trim(),
  postal_code: c.postalCode.trim(),
  city: c.city.trim(),
  notes: nul(c.notes ?? ''),
})

export const toAppliance = (r: Row): Appliance => ({
  id: r.id,
  clientId: r.client_id,
  type: r.type,
  brand: r.brand ?? '',
  model: r.model ?? '',
  serialNumber: opt(r.serial_number),
  purchaseDate: opt(r.purchase_date),
  notes: opt(r.notes),
  createdAt: r.created_at,
})

export const fromApplianceFields = (a: Omit<NewAppliance, 'clientId'>): Row => ({
  type: a.type.trim(),
  brand: a.brand.trim(),
  model: a.model.trim(),
  serial_number: nul(a.serialNumber ?? ''),
  purchase_date: nul(a.purchaseDate ?? ''),
  notes: nul(a.notes ?? ''),
})

export const fromAppliance = (a: NewAppliance, companyId: string): Row => ({
  company_id: companyId,
  client_id: a.clientId,
  type: a.type.trim(),
  brand: a.brand.trim(),
  model: a.model.trim(),
  serial_number: nul(a.serialNumber ?? ''),
  purchase_date: nul(a.purchaseDate ?? ''),
  notes: nul(a.notes ?? ''),
})

export const toRepair = (r: Row): Repair => ({
  id: r.id,
  reference: r.reference,
  clientId: r.client_id,
  applianceId: r.appliance_id,
  createdAt: r.created_at,
  problem: r.problem ?? '',
  diagnosis: opt(r.diagnosis),
  workDone: opt(r.work_done),
  parts: opt(r.parts),
  laborCost: Number(r.labor_cost ?? 0),
  partsCost: Number(r.parts_cost ?? 0),
  status: r.status as RepairStatus,
  internalNotes: opt(r.internal_notes),
  visitAt: opt(r.visit_at),
  deliveredAt: opt(r.delivered_at),
  paidAt: opt(r.paid_at),
})

export const fromRepairPatch = (p: RepairPatch): Row => {
  const row: Row = {}
  if (p.clientId !== undefined) row.client_id = p.clientId
  if (p.applianceId !== undefined) row.appliance_id = p.applianceId
  if (p.problem !== undefined) row.problem = p.problem
  if (p.diagnosis !== undefined) row.diagnosis = nul(p.diagnosis)
  if (p.workDone !== undefined) row.work_done = nul(p.workDone)
  if (p.parts !== undefined) row.parts = nul(p.parts)
  if (p.laborCost !== undefined) row.labor_cost = Math.max(0, Number(p.laborCost) || 0)
  if (p.partsCost !== undefined) row.parts_cost = Math.max(0, Number(p.partsCost) || 0)
  if (p.status !== undefined) row.status = p.status
  if (p.internalNotes !== undefined) row.internal_notes = nul(p.internalNotes)
  if (p.visitAt !== undefined) row.visit_at = nul(p.visitAt)
  if (p.paidAt !== undefined) row.paid_at = nul(p.paidAt)
  return row
}

export const toQuoteItem = (r: Row): QuoteItem => ({
  id: r.id,
  kind: (r.kind ?? 'otro') as QuoteItemKind,
  concept: r.concept ?? '',
  quantity: Number(r.quantity ?? 1),
  unitPrice: Number(r.unit_price ?? 0),
})

export const toQuote = (r: Row): Quote => ({
  id: r.id,
  reference: r.reference,
  clientId: r.client_id,
  repairId: opt(r.repair_id),
  description: r.description ?? '',
  vatRate: Number(r.vat_rate ?? 21),
  status: r.status as QuoteStatus,
  issuedOn: r.issued_on,
  createdAt: r.created_at,
  items: ((r.quote_items ?? []) as Row[]).sort((a, b) => (a.position ?? 0) - (b.position ?? 0)).map(toQuoteItem),
})

export const fromQuotePatch = (p: QuotePatch): Row => {
  const row: Row = {}
  if (p.repairId !== undefined) row.repair_id = p.repairId || null
  if (p.description !== undefined) row.description = p.description
  if (p.vatRate !== undefined) row.vat_rate = Math.min(100, Math.max(0, Number(p.vatRate) || 0))
  if (p.status !== undefined) row.status = p.status
  if (p.issuedOn !== undefined) row.issued_on = p.issuedOn
  return row
}

export const fromQuoteItems = (items: QuoteItem[]) =>
  items.map((i) => ({
    kind: i.kind,
    concept: i.concept.trim() || 'Concepto',
    quantity: Number(i.quantity) > 0 ? Number(i.quantity) : 1,
    unit_price: Number(i.unitPrice) || 0,
  }))
