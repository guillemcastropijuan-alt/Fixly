import type { SupabaseClient } from '@supabase/supabase-js'
import type { Appliance, Attachment, Client, Quote, Repair } from '../types'
import { idb } from '../lib/idb'
import { deliveredAfter } from '../lib/warranty'
import type { QuotePatch, RepairPatch } from './api'
import { fromAppliance, fromClient, fromQuoteItems, fromQuotePatch, fromRepairPatch } from './mappers'

// Cola de cambios. Todo lo que un técnico hace en casa del cliente pasa por aquí:
// primero se guarda en el móvil y después se sube, en el mismo orden. Los
// identificadores se crean en el móvil, así que repetir un envío no duplica nada.

export type Change =
  | { type: 'addClient'; client: Client }
  | { type: 'addAppliance'; appliance: Appliance }
  | { type: 'addRepair'; repair: Repair }
  | { type: 'updateRepair'; id: string; patch: RepairPatch }
  | { type: 'addQuote'; quote: Quote }
  | { type: 'updateQuote'; id: string; patch: QuotePatch }
  | { type: 'addPhoto'; attachment: Omit<Attachment, 'url'>; bytes: ArrayBuffer }
  | { type: 'deletePhoto'; id: string; repairId: string; storagePath?: string }

export interface QueuedChange {
  seq: number
  userId: string
  companyId: string
  change: Change
  /** Motivo si el servidor lo ha rechazado (no es un problema de conexión). */
  failed?: string
}

export const listQueue = async (userId: string) =>
  ((await idb('outbox', 'readonly', (s) => s.getAll())) as QueuedChange[]).filter((q) => q.userId === userId)
export const addToQueue = (item: Omit<QueuedChange, 'seq'>) => idb('outbox', 'readwrite', (s) => s.add(item)) as Promise<number>
export const removeFromQueue = (seq: number) => idb('outbox', 'readwrite', (s) => s.delete(seq))
export const saveInQueue = (item: QueuedChange) => idb('outbox', 'readwrite', (s) => s.put(item))

export interface Collections {
  clients: Client[]
  appliances: Appliance[]
  repairs: Repair[]
  quotes: Quote[]
}

/** Aplica un cambio a los datos en pantalla. Repetirlo no cambia el resultado. */
export function applyChange<T extends Collections>(d: T, c: Change): T {
  const add = <X extends { id: string }>(list: X[], item: X) => (list.some((x) => x.id === item.id) ? list : [item, ...list])
  switch (c.type) {
    case 'addClient':
      return { ...d, clients: add(d.clients, c.client) }
    case 'addAppliance':
      return { ...d, appliances: add(d.appliances, c.appliance) }
    case 'addRepair':
      return { ...d, repairs: add(d.repairs, c.repair) }
    case 'updateRepair':
      return {
        ...d,
        repairs: d.repairs.map((r) =>
          r.id === c.id ? { ...r, ...c.patch, ...(c.patch.status && c.patch.status !== r.status ? { deliveredAt: deliveredAfter(c.patch.status) } : {}) } : r,
        ),
      }
    case 'addQuote':
      return { ...d, quotes: add(d.quotes, c.quote) }
    case 'updateQuote':
      return { ...d, quotes: d.quotes.map((q) => (q.id === c.id ? { ...q, ...c.patch } : q)) }
    default:
      return d
  }
}

interface DbError {
  message?: string
  code?: string
  statusCode?: string | number
  status?: number
}

/** ¿Es un fallo de conexión o de sesión caducada? Entonces se reintenta más tarde. */
export function isRetryable(e: unknown) {
  const err = (e ?? {}) as DbError
  const status = Number(err.statusCode ?? err.status ?? 0)
  if (/fetch|network|load failed|timeout|conexi|jwt expired|exp.? claim/i.test(err.message ?? '')) return true
  if (status >= 500 || status === 429 || status === 408) return true
  return /^PGRST(0|3)/.test(err.code ?? '') || (!err.code && !status)
}

function withTimeout<T>(p: PromiseLike<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms)
    Promise.resolve(p).then(
      (v) => {
        clearTimeout(t)
        resolve(v)
      },
      (e) => {
        clearTimeout(t)
        reject(e)
      },
    )
  })
}

const ALREADY_THERE = '23505' // clave repetida: un envío anterior sí llegó

/** Lo que tiene que existir ya en el servidor para que este cambio tenga sentido. */
export function needs(c: Change): (string | undefined)[] {
  switch (c.type) {
    case 'addClient':
      return []
    case 'addAppliance':
      return [c.appliance.clientId]
    case 'addRepair':
      return [c.repair.clientId, c.repair.applianceId]
    case 'addQuote':
      return [c.quote.clientId, c.quote.repairId]
    case 'updateRepair':
    case 'updateQuote':
      return [c.id]
    case 'addPhoto':
      return [c.attachment.repairId]
    case 'deletePhoto':
      return [c.repairId]
  }
}

/** Identificador de lo que crea este cambio, si crea algo. */
export function creates(c: Change) {
  if (c.type === 'addClient') return c.client.id
  if (c.type === 'addAppliance') return c.appliance.id
  if (c.type === 'addRepair') return c.repair.id
  return c.type === 'addQuote' ? c.quote.id : undefined
}

/** Une dos ediciones seguidas de lo mismo. */
export function merge(a: Change, b: Change): Change | null {
  if (a.type === 'updateRepair' && b.type === 'updateRepair' && a.id === b.id) return { ...a, patch: { ...a.patch, ...b.patch } }
  if (a.type === 'updateQuote' && b.type === 'updateQuote' && a.id === b.id) return { ...a, patch: { ...a.patch, ...b.patch } }
  return null
}

/** Envía un cambio. Devuelve el número de la reparación o presupuesto si se acaba de crear. */
export async function sendChange(db: SupabaseClient, companyId: string, c: Change): Promise<{ reference?: string }> {
  const check = (r: { error: DbError | null }, okCode?: string) => {
    if (r.error && r.error.code !== okCode) throw r.error
  }
  switch (c.type) {
    case 'addClient':
      check(await withTimeout(db.from('clients').insert({ id: c.client.id, ...fromClient(c.client, companyId) }), 20000), ALREADY_THERE)
      return {}
    case 'addAppliance':
      check(await withTimeout(db.from('appliances').insert({ id: c.appliance.id, ...fromAppliance(c.appliance, companyId) }), 20000), ALREADY_THERE)
      return {}
    case 'addRepair': {
      const r = c.repair
      check(
        await withTimeout(
          db.from('repairs').insert({ id: r.id, company_id: companyId, client_id: r.clientId, appliance_id: r.applianceId, problem: r.problem, internal_notes: r.internalNotes ?? null, created_at: r.createdAt }),
          20000,
        ),
        ALREADY_THERE,
      )
      const res = await withTimeout(db.from('repairs').select('reference').eq('id', r.id).single(), 20000)
      check(res)
      return { reference: res.data?.reference }
    }
    case 'updateRepair':
      check(await withTimeout(db.from('repairs').update(fromRepairPatch(c.patch)).eq('id', c.id), 20000))
      return {}
    case 'addQuote': {
      const q = c.quote
      check(
        await withTimeout(
          db.from('quotes').insert({ id: q.id, company_id: companyId, client_id: q.clientId, repair_id: q.repairId ?? null, description: q.description, vat_rate: q.vatRate, issued_on: q.issuedOn }),
          20000,
        ),
        ALREADY_THERE,
      )
      if (q.items.length) check(await withTimeout(db.rpc('save_quote_items', { p_quote_id: q.id, p_items: fromQuoteItems(q.items) }), 20000))
      const res = await withTimeout(db.from('quotes').select('reference').eq('id', q.id).single(), 20000)
      check(res)
      return { reference: res.data?.reference }
    }
    case 'updateQuote': {
      const row = fromQuotePatch(c.patch)
      if (Object.keys(row).length) check(await withTimeout(db.from('quotes').update(row).eq('id', c.id), 20000))
      if (c.patch.items) check(await withTimeout(db.rpc('save_quote_items', { p_quote_id: c.id, p_items: fromQuoteItems(c.patch.items) }), 20000))
      return {}
    }
    case 'addPhoto': {
      const a = c.attachment
      const up = await withTimeout(db.storage.from('attachments').upload(a.storagePath!, new Blob([c.bytes], { type: a.mimeType }), { contentType: a.mimeType || undefined, upsert: false }), 90000)
      if (up.error && !/exists|duplicate/i.test(up.error.message)) throw up.error
      check(
        await withTimeout(db.from('repair_attachments').insert({ id: a.id, company_id: companyId, repair_id: a.repairId, storage_path: a.storagePath, file_name: a.fileName, mime_type: a.mimeType || null }), 20000),
        ALREADY_THERE,
      )
      return {}
    }
    case 'deletePhoto':
      check(await withTimeout(db.from('repair_attachments').delete().eq('id', c.id), 20000))
      if (c.storagePath) await withTimeout(db.storage.from('attachments').remove([c.storagePath]), 20000).catch(() => {})
      return {}
  }
}
