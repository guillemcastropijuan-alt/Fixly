import type { Appliance, Client, Repair, RepairStatus } from '../../types'
import { normalize, uid } from '../format'
import type { FieldKey, Mapping } from './fields'
import type { Cell } from './readFile'

// Convierte las filas del archivo en clientes, equipos y reparaciones nuevos,
// sin repetir los que ya existen ni los que aparecen varias veces en el archivo.

export interface ImportBatch {
  clients: Client[]
  appliances: Appliance[]
  /** La referencia va vacía: el número nuevo lo asigna Bolty. */
  repairs: Repair[]
}

export interface ImportPlan {
  batch: ImportBatch
  /** Filas que no aportan nada nuevo. */
  repeated: number
  skipped: { row: number; reason: string }[]
  warnings: { row: number; text: string }[]
}

interface Existing {
  clients: Client[]
  appliances: Appliance[]
  repairs: Repair[]
}

export const PREVIOUS_REF = 'Nº anterior: '

export function buildImport(rows: Cell[][], numbers: number[], mapping: Mapping, existing: Existing, defaultStatus: RepairStatus): ImportPlan {
  const col = new Map<FieldKey, number>()
  mapping.forEach((k, i) => k && !col.has(k) && col.set(k, i))
  const batch: ImportBatch = { clients: [], appliances: [], repairs: [] }
  const plan: ImportPlan = { batch, repeated: 0, skipped: [], warnings: [] }
  const now = new Date().toISOString()

  // Índices para encontrar repetidos deprisa
  const clientsByPhone = new Map<string, Client[]>()
  const clientsByName = new Map<string, Client[]>()
  const push = <T,>(m: Map<string, T[]>, k: string, v: T) => {
    const list = m.get(k)
    if (list) list.push(v)
    else m.set(k, [v])
  }
  const indexClient = (c: Client) => {
    if (phoneKey(c.phone)) push(clientsByPhone, phoneKey(c.phone), c)
    push(clientsByName, key(c.name), c)
  }
  existing.clients.forEach(indexClient)
  const appliancesByClient = new Map<string, Appliance[]>()
  existing.appliances.forEach((a) => push(appliancesByClient, a.clientId, a))
  const repairsByAppliance = new Map<string, Repair[]>()
  existing.repairs.forEach((r) => push(repairsByAppliance, r.applianceId, r))

  rows.forEach((row, i) => {
    const n = numbers[i]
    const raw = (k: FieldKey): Cell => (col.has(k) ? row[col.get(k)!] ?? null : null)
    const text = (k: FieldKey) => cellText(raw(k))
    const before = batch.clients.length + batch.appliances.length + batch.repairs.length

    // ---------- Cliente ----------
    const phone = text('phone')
    const name = [text('name'), text('surname')].filter(Boolean).join(' ') || (phone ? `Cliente ${phone}` : '')
    if (!name) {
      plan.skipped.push({ row: n, reason: 'no tiene nombre ni teléfono del cliente' })
      return
    }
    let client = findClient(name, phone, Boolean(text('name')), clientsByPhone, clientsByName)
    if (!client) {
      const cp = text('postalCode')
      client = {
        id: uid(),
        name,
        phone,
        email: text('email') || undefined,
        address: text('address'),
        postalCode: /^\d{4}$/.test(cp) ? `0${cp}` : cp, // Excel se come el 0 de 08001
        city: text('city'),
        notes: text('clientNotes') || undefined,
        createdAt: now,
      }
      batch.clients.push(client)
      indexClient(client)
    }

    // ---------- Electrodoméstico ----------
    const type = text('type')
    const brand = text('brand')
    const model = text('model')
    const serial = text('serial')
    const problem = text('problem')
    const hasRepair = Boolean(problem || text('diagnosis') || text('workDone') || text('reference') || text('parts'))
    const hasAppliance = Boolean(type || brand || model || serial)
    let appliance: Appliance | undefined
    if (hasAppliance || hasRepair) {
      const wanted = { type: type || 'Electrodoméstico', brand, model, serial }
      appliance = (appliancesByClient.get(client.id) ?? []).find((a) => sameAppliance(a, wanted))
      if (!appliance) {
        const purchase = toDate(raw('purchaseDate'))
        if (raw('purchaseDate') && text('purchaseDate') && !purchase) plan.warnings.push({ row: n, text: `no se entiende la fecha de compra «${text('purchaseDate')}»` })
        appliance = {
          id: uid(),
          clientId: client.id,
          type: wanted.type,
          brand,
          model,
          serialNumber: serial || undefined,
          purchaseDate: purchase ? isoDay(purchase) : undefined,
          notes: text('applianceNotes') || undefined,
          createdAt: now,
        }
        batch.appliances.push(appliance)
        push(appliancesByClient, client.id, appliance)
      }
    }

    // ---------- Reparación ----------
    if (hasRepair && appliance) {
      const ref = text('reference')
      const date = toDate(raw('date'))
      if (text('date') && !date) plan.warnings.push({ row: n, text: `no se entiende la fecha «${text('date')}»; se pondrá la de hoy` })
      const finalProblem = problem || text('diagnosis') || text('workDone') || `Reparación ${ref}`.trim()
      const same = (repairsByAppliance.get(appliance.id) ?? []).some(
        (r) =>
          (ref && (r.reference === ref || (r.internalNotes ?? '').split('\n').includes(PREVIOUS_REF + ref))) ||
          (key(r.problem) === key(finalProblem) && (!date || isoDay(new Date(r.createdAt)) === isoDay(date)) && !(ref && (r.internalNotes ?? '').includes(PREVIOUS_REF))),
      )
      if (!same) {
        const money = (k: FieldKey) => {
          const v = toMoney(raw(k))
          if (v === null) {
            if (text(k)) plan.warnings.push({ row: n, text: `no se entiende el importe «${text(k)}»; se pondrá 0 €` })
            return 0
          }
          return v
        }
        const split = col.has('laborCost') || col.has('partsCost')
        const statusText = text('status')
        const status = toStatus(statusText)
        if (statusText && !status) plan.warnings.push({ row: n, text: `no se reconoce el estado «${statusText}»` })
        const repair: Repair = {
          id: uid(),
          reference: '',
          clientId: client.id,
          applianceId: appliance.id,
          createdAt: (date ?? new Date()).toISOString(),
          problem: finalProblem,
          diagnosis: text('diagnosis') || undefined,
          workDone: text('workDone') || undefined,
          parts: text('parts') || undefined,
          laborCost: money(split ? 'laborCost' : 'baseTotal'),
          partsCost: money('partsCost'),
          status: status ?? defaultStatus,
          paidAt: isPaid(text('paid'), statusText, status ?? defaultStatus) ? (date ?? new Date()).toISOString() : undefined,
          internalNotes: [ref && PREVIOUS_REF + ref, text('repairNotes')].filter(Boolean).join('\n') || undefined,
        }
        batch.repairs.push(repair)
        push(repairsByAppliance, appliance.id, repair)
      }
    }

    if (batch.clients.length + batch.appliances.length + batch.repairs.length === before) plan.repeated++
  })

  // De la más antigua a la más nueva, para que la numeración siga ese orden
  batch.repairs.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  return plan
}

// ---------- Comparaciones ----------
const key = (s: string) => normalize(s).replace(/[^a-z0-9]+/g, ' ').trim()

/** Teléfono sin espacios ni prefijo de España. */
export function phoneKey(p: string) {
  const d = p.replace(/\D/g, '')
  return d.length > 9 ? d.replace(/^(?:00)?34(?=\d{9}$)/, '') : d
}

function findClient(name: string, phone: string, hasName: boolean, byPhone: Map<string, Client[]>, byName: Map<string, Client[]>) {
  const p = phoneKey(phone)
  const k = key(name)
  if (p) {
    // Mismo teléfono: es el mismo cliente si todas las palabras de un nombre están en el otro
    // («Ana García» y «García López, Ana»). Con nombres distintos se respetan los dos.
    const words = k.split(' ')
    const hit = (byPhone.get(p) ?? []).find((c) => {
      const other = key(c.name).split(' ')
      return !hasName || words.every((w) => other.includes(w)) || other.every((w) => words.includes(w))
    })
    if (hit) return hit
  }
  // Mismo nombre: solo si a uno de los dos le falta el teléfono
  return (byName.get(k) ?? []).find((c) => !p || !phoneKey(c.phone))
}

function sameAppliance(a: Appliance, w: { type: string; brand: string; model: string; serial: string }) {
  if (a.serialNumber && w.serial) return key(a.serialNumber) === key(w.serial)
  return key(a.type) === key(w.type) && key(a.brand) === key(w.brand) && key(a.model) === key(w.model)
}

// ---------- Conversión de valores ----------
export function cellText(c: Cell): string {
  if (c === null || c === undefined) return ''
  if (c instanceof Date) return c.toISOString().slice(0, 10)
  // Quita el apóstrofo que protege las fórmulas en los CSV
  return String(c).trim().replace(/^'(?=[=+\-@])/, '')
}

export function isoDay(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Acepta fechas de Excel, 31/12/2026, 31-12-26 y 2026-12-31. Siempre día antes que mes. */
export function toDate(c: Cell): Date | null {
  if (c === null || c === '') return null
  let y: number, m: number, d: number
  if (c instanceof Date) [y, m, d] = [c.getUTCFullYear(), c.getUTCMonth() + 1, c.getUTCDate()]
  else if (typeof c === 'number') {
    if (c < 20000 || c > 80000) return null // número de serie de fecha de Excel
    const e = new Date(Math.round((Math.floor(c) - 25569) * 86400000))
    ;[y, m, d] = [e.getUTCFullYear(), e.getUTCMonth() + 1, e.getUTCDate()]
  } else {
    const s = String(c).trim()
    const iso = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/)
    const es = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?!\d)/)
    if (iso) [y, m, d] = [+iso[1], +iso[2], +iso[3]]
    else if (es) [y, m, d] = [+es[3] < 100 ? 2000 + +es[3] : +es[3], +es[2], +es[1]]
    else return null
  }
  const out = new Date(y, m - 1, d, 12)
  return y >= 1950 && y <= 2100 && out.getMonth() === m - 1 && out.getDate() === d ? out : null
}

/** «1.234,56 €», «1234.56», 45… Devuelve null si está vacío o no es un importe válido. */
export function toMoney(c: Cell): number | null {
  if (typeof c === 'number') return c >= 0 && c < 1e8 ? Math.round(c * 100) / 100 : null
  let s = cellText(c).replace(/€|eur(os)?/gi, '').replace(/\s/g, '')
  if (!s) return null
  const comma = s.lastIndexOf(',')
  const dot = s.lastIndexOf('.')
  if (comma > dot) s = s.replace(/\./g, '').replace(',', '.')
  else if (dot > comma && comma >= 0) s = s.replace(/,/g, '')
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '') // 1.234 = mil doscientos
  if (!/^\d+(\.\d+)?$/.test(s)) return null
  const v = Number(s)
  return v < 1e8 ? Math.round(v * 100) / 100 : null
}

const OWED = /(pendiente|falta|sin|no) (de |por )?(cobr|pag|abon)/

/** Lo entregado hace tiempo se da por cobrado salvo que el archivo diga lo contrario. */
function isPaid(paid: string, statusText: string, status: RepairStatus) {
  const p = key(paid)
  if (p) return !/^(no|n|0|false|falso|pendiente)\b/.test(p)
  return status === 'entregada' && !OWED.test(key(statusText))
}

export function toStatus(s: string): RepairStatus | null {
  const k = key(s)
  if (OWED.test(k)) return 'entregada'
  if (!k || /^(no|sin) /.test(k)) return null
  if (/entregad|cobrad|facturad|pagad|cerrad|archivad|delivered|closed|paid/.test(k)) return 'entregada'
  if (/pieza|recambio|repuesto|material|parts/.test(k)) return 'esperando_piezas'
  if (/finaliz|terminad|completad|reparad[oa]|listo|lista|hech[oa]|acabad|done|completed|finished/.test(k)) return 'finalizada'
  if (/revision|revisando|diagnos|presupuest/.test(k)) return 'en_revision'
  if (/reparacion|en curso|proceso|progress|taller/.test(k)) return 'en_reparacion'
  if (/pendiente|nuev[oa]|abiert[oa]|recibid|entrada|pending|new|open/.test(k)) return 'pendiente'
  return null
}
