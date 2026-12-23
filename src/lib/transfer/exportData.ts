import type { Appliance, Client, CompanySettings, Quote, Repair } from '../../types'
import { ITEM_KIND_LABEL, QUOTE_STATUS_LABEL, itemAmount, quoteTotals } from '../quotes'
import { STATUS_LABEL } from '../status'
import { isoDay } from './buildImport'

// Exportación de todos los datos. Los títulos de las columnas son los mismos que
// reconoce la importación, así que lo exportado se puede volver a importar.

export interface ExportSource {
  company: CompanySettings
  clients: Client[]
  appliances: Appliance[]
  repairs: Repair[]
  quotes: Quote[]
  /** Añade la columna «Cobrada». */
  hasPayments?: boolean
}

type Value = string | number | Date | null
export interface ExportTable {
  name: string
  columns: { title: string; width: number; money?: boolean }[]
  rows: Value[][]
}

/** Mediodía UTC: así la fecha no cambia de día en ninguna zona horaria. */
const day = (iso?: string): Date | null => {
  if (!iso) return null
  const d = iso.length === 10 ? iso : isoDay(new Date(iso))
  return new Date(`${d}T12:00:00Z`)
}

const CLIENT_COLS = [{ title: 'Cliente', width: 28 }, { title: 'Teléfono', width: 15 }]
const APPLIANCE_COLS = [{ title: 'Tipo de equipo', width: 18 }, { title: 'Marca', width: 14 }, { title: 'Modelo', width: 20 }, { title: 'Nº de serie', width: 18 }]

export function exportTables(src: ExportSource): ExportTable[] {
  const client = new Map(src.clients.map((c) => [c.id, c]))
  const appliance = new Map(src.appliances.map((a) => [a.id, a]))
  const repair = new Map(src.repairs.map((r) => [r.id, r]))
  const who = (id: string): Value[] => [client.get(id)?.name ?? '', client.get(id)?.phone ?? '']
  const what = (id: string): Value[] => {
    const a = appliance.get(id)
    return [a?.type ?? '', a?.brand ?? '', a?.model ?? '', a?.serialNumber ?? '']
  }
  return [
    {
      name: 'Clientes',
      columns: [...CLIENT_COLS, { title: 'Correo', width: 26 }, { title: 'Dirección', width: 34 }, { title: 'Código postal', width: 14 }, { title: 'Localidad', width: 18 }, { title: 'Notas del cliente', width: 36 }],
      rows: src.clients.map((c) => [c.name, c.phone, c.email ?? '', c.address, c.postalCode, c.city, c.notes ?? '']),
    },
    {
      name: 'Electrodomésticos',
      columns: [...CLIENT_COLS, ...APPLIANCE_COLS, { title: 'Fecha de compra', width: 16 }, { title: 'Notas del equipo', width: 36 }],
      rows: src.appliances.map((a) => [...who(a.clientId), ...what(a.id), day(a.purchaseDate), a.notes ?? '']),
    },
    {
      name: 'Reparaciones',
      columns: [
        { title: 'Nº de reparación', width: 17 }, { title: 'Fecha', width: 12 }, { title: 'Estado', width: 17 }, ...CLIENT_COLS, ...APPLIANCE_COLS,
        { title: 'Avería', width: 36 }, { title: 'Diagnóstico', width: 36 }, { title: 'Trabajo realizado', width: 36 }, { title: 'Piezas', width: 28 },
        { title: 'Mano de obra', width: 14, money: true }, { title: 'Coste de piezas', width: 15, money: true }, { title: 'Total sin IVA', width: 14, money: true },
        ...(src.hasPayments ? [{ title: 'Cobrada', width: 10 }] : []),
        { title: 'Notas internas', width: 36 },
      ],
      rows: src.repairs.map((r) => [
        r.reference, day(r.createdAt), STATUS_LABEL[r.status], ...who(r.clientId), ...what(r.applianceId),
        r.problem, r.diagnosis ?? '', r.workDone ?? '', r.parts ?? '', r.laborCost, r.partsCost, Math.round((r.laborCost + r.partsCost) * 100) / 100, ...(src.hasPayments ? [r.paidAt ? 'Sí' : 'No'] : []), r.internalNotes ?? '',
      ]),
    },
    {
      name: 'Presupuestos',
      columns: [
        { title: 'Nº de presupuesto', width: 18 }, { title: 'Fecha', width: 12 }, { title: 'Estado', width: 12 }, ...CLIENT_COLS, { title: 'Nº de reparación', width: 17 },
        { title: 'Descripción', width: 40 }, { title: 'Base imponible', width: 15, money: true }, { title: 'IVA (%)', width: 9 }, { title: 'IVA (€)', width: 11, money: true }, { title: 'Total', width: 12, money: true },
      ],
      rows: src.quotes.map((q) => {
        const t = quoteTotals(q)
        return [q.reference, day(q.issuedOn), QUOTE_STATUS_LABEL[q.status], ...who(q.clientId), (q.repairId && repair.get(q.repairId)?.reference) || '', q.description, t.base, q.vatRate, t.vat, t.total]
      }),
    },
    {
      name: 'Conceptos',
      columns: [{ title: 'Nº de presupuesto', width: 18 }, { title: 'Clase', width: 14 }, { title: 'Concepto', width: 40 }, { title: 'Cantidad', width: 10 }, { title: 'Precio', width: 12, money: true }, { title: 'Importe', width: 12, money: true }],
      rows: src.quotes.flatMap((q) => q.items.map((i) => [q.reference, ITEM_KIND_LABEL[i.kind], i.concept, i.quantity, i.unitPrice, itemAmount(i)])),
    },
  ]
}

export async function toXlsx(tables: ExportTable[]): Promise<Blob> {
  const { default: writeExcelFile } = await import('write-excel-file/browser')
  const sheets = tables.map((t) => ({
    sheet: t.name,
    stickyRowsCount: 1,
    columns: t.columns.map((c) => ({ width: c.width })),
    data: [
      t.columns.map((c) => ({ value: c.title, fontWeight: 'bold' as const, backgroundColor: '#E8EEFB' })),
      ...t.rows.map((r) =>
        r.map((v, i) => {
          if (v === null || v === '') return null
          if (v instanceof Date) return { value: v, type: Date, format: 'dd/mm/yyyy' }
          if (typeof v === 'number') return { value: v, type: Number, format: t.columns[i].money ? '#,##0.00' : undefined }
          return { value: v.slice(0, 32000), type: String }
        }),
      ),
    ],
  }))
  return writeExcelFile(sheets).toBlob()
}

/** CSV con punto y coma y BOM, que es como lo abre bien el Excel en español. */
export function toCsv(t: ExportTable): Blob {
  const cell = (v: Value) => {
    let s = v === null ? '' : v instanceof Date ? v.toISOString().slice(0, 10).split('-').reverse().join('/') : typeof v === 'number' ? String(v).replace('.', ',') : v
    // Un texto que empieza por = @ + - podría ejecutarse como fórmula al abrirlo (los teléfonos +34 se dejan)
    if (typeof v === 'string' && /^(?:[=@\t]|[+-](?![\d\s()]+$))/.test(s)) s = `'${s}`
    return /[;"\r\n]/.test(s) || s !== s.trim() ? `"${s.replace(/"/g, '""')}"` : s
  }
  const lines = [t.columns.map((c) => cell(c.title)), ...t.rows.map((r) => r.map(cell))].map((r) => r.join(';'))
  return new Blob(['\uFEFF' + lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' })
}

/** Plantilla vacía para quien quiera pasar los datos a mano. */
export function templateTable(): ExportTable {
  const [clients, , repairs] = exportTables({ company: {} as CompanySettings, clients: [], appliances: [], repairs: [], quotes: [] })
  const seen = new Set(clients.columns.map((c) => c.title))
  return { name: 'Importar a Bolty', columns: [...clients.columns, ...repairs.columns.filter((c) => !seen.has(c.title) && c.title !== 'Total sin IVA')], rows: [] }
}
