import { normalize } from '../format'
import type { Cell } from './readFile'

// Campos que se pueden importar y nombres de columna que se reconocen solos.

export type FieldKey =
  | 'name' | 'surname' | 'phone' | 'email' | 'address' | 'postalCode' | 'city' | 'clientNotes'
  | 'type' | 'brand' | 'model' | 'serial' | 'purchaseDate' | 'applianceNotes'
  | 'reference' | 'date' | 'problem' | 'diagnosis' | 'workDone' | 'parts' | 'laborCost' | 'partsCost' | 'baseTotal' | 'status' | 'paid' | 'repairNotes'

export type FieldGroup = 'Cliente' | 'Electrodoméstico' | 'Reparación'

export const FIELDS: { key: FieldKey; label: string; group: FieldGroup; aliases: string[] }[] = [
  { key: 'name', label: 'Nombre', group: 'Cliente', aliases: ['cliente', 'nombre', 'nombre cliente', 'nombre completo', 'nombre y apellidos', 'razon social', 'titular', 'contacto', 'name', 'full name', 'customer', 'customer name', 'client', 'client name', 'nom', 'client nom'] },
  { key: 'surname', label: 'Apellidos', group: 'Cliente', aliases: ['apellidos', 'apellido', 'last name', 'surname', 'cognoms'] },
  { key: 'phone', label: 'Teléfono', group: 'Cliente', aliases: ['telefono', 'telefono cliente', 'telefono 1', 'telefono movil', 'movil', 'tel', 'telf', 'tlf', 'tfno', 'phone', 'phone number', 'mobile', 'telefon', 'mobil'] },
  { key: 'email', label: 'Correo', group: 'Cliente', aliases: ['correo', 'correo electronico', 'email', 'e mail', 'mail', 'email cliente', 'correo cliente'] },
  { key: 'address', label: 'Dirección', group: 'Cliente', aliases: ['direccion', 'direccion cliente', 'domicilio', 'calle', 'address', 'street', 'adreca'] },
  { key: 'postalCode', label: 'Código postal', group: 'Cliente', aliases: ['codigo postal', 'cp', 'c p', 'cod postal', 'zip', 'zip code', 'postal code', 'codi postal'] },
  { key: 'city', label: 'Localidad', group: 'Cliente', aliases: ['localidad', 'poblacion', 'ciudad', 'municipio', 'city', 'town', 'poblacio', 'ciutat'] },
  { key: 'clientNotes', label: 'Notas del cliente', group: 'Cliente', aliases: ['notas cliente', 'notas del cliente', 'observaciones cliente', 'observaciones del cliente'] },

  { key: 'type', label: 'Tipo de equipo', group: 'Electrodoméstico', aliases: ['tipo', 'tipo de equipo', 'tipo equipo', 'tipo de aparato', 'tipo de electrodomestico', 'electrodomestico', 'aparato', 'equipo', 'producto', 'appliance', 'device', 'equipment', 'electrodomestic', 'aparell'] },
  { key: 'brand', label: 'Marca', group: 'Electrodoméstico', aliases: ['marca', 'fabricante', 'brand', 'make', 'manufacturer'] },
  { key: 'model', label: 'Modelo', group: 'Electrodoméstico', aliases: ['modelo', 'model'] },
  { key: 'serial', label: 'Nº de serie', group: 'Electrodoméstico', aliases: ['n de serie', 'no de serie', 'n serie', 'no serie', 'numero de serie', 'numero serie', 'num serie', 'serie', 's n', 'serial', 'serial number'] },
  { key: 'purchaseDate', label: 'Fecha de compra', group: 'Electrodoméstico', aliases: ['fecha de compra', 'fecha compra', 'purchase date'] },
  { key: 'applianceNotes', label: 'Notas del equipo', group: 'Electrodoméstico', aliases: ['notas equipo', 'notas del equipo', 'notas del electrodomestico', 'informacion adicional'] },

  { key: 'reference', label: 'Nº de reparación', group: 'Reparación', aliases: ['n de reparacion', 'no de reparacion', 'n reparacion', 'no reparacion', 'numero de reparacion', 'referencia', 'n orden', 'no orden', 'numero de orden', 'orden', 'n parte', 'no parte', 'parte', 'reference', 'ticket', 'job number'] },
  { key: 'date', label: 'Fecha', group: 'Reparación', aliases: ['fecha', 'fecha entrada', 'fecha de entrada', 'fecha de creacion', 'fecha creacion', 'fecha reparacion', 'fecha de reparacion', 'fecha de aviso', 'fecha aviso', 'date', 'created', 'created at', 'data'] },
  { key: 'problem', label: 'Avería', group: 'Reparación', aliases: ['averia', 'problema', 'descripcion del problema', 'descripcion averia', 'descripcion de la averia', 'sintoma', 'fallo', 'motivo', 'problem', 'issue', 'fault'] },
  { key: 'diagnosis', label: 'Diagnóstico', group: 'Reparación', aliases: ['diagnostico', 'diagnosis', 'diagnostic'] },
  { key: 'workDone', label: 'Trabajo realizado', group: 'Reparación', aliases: ['trabajo realizado', 'trabajo', 'trabajos realizados', 'reparacion', 'reparacion realizada', 'solucion', 'work done', 'solution'] },
  { key: 'parts', label: 'Piezas', group: 'Reparación', aliases: ['piezas', 'piezas utilizadas', 'materiales', 'recambios', 'repuestos', 'parts'] },
  { key: 'laborCost', label: 'Mano de obra (€, sin IVA)', group: 'Reparación', aliases: ['mano de obra', 'mano de obra sin iva', 'importe mano de obra', 'coste mano de obra', 'labor', 'labour', 'labor cost'] },
  { key: 'partsCost', label: 'Coste de piezas (€, sin IVA)', group: 'Reparación', aliases: ['coste de piezas', 'coste piezas', 'importe piezas', 'importe materiales', 'piezas sin iva', 'parts cost'] },
  { key: 'baseTotal', label: 'Importe total (€, sin IVA)', group: 'Reparación', aliases: ['total sin iva', 'importe sin iva', 'base imponible', 'subtotal'] },
  { key: 'status', label: 'Estado', group: 'Reparación', aliases: ['estado', 'estado reparacion', 'estado de la reparacion', 'situacion', 'status', 'estat'] },
  { key: 'paid', label: 'Cobrada (sí/no)', group: 'Reparación', aliases: ['cobrada', 'cobrado', 'pagada', 'pagado', 'cobro', 'paid'] },
  { key: 'repairNotes', label: 'Notas internas', group: 'Reparación', aliases: ['notas internas', 'notas reparacion', 'notas de la reparacion'] },
]

export type Mapping = (FieldKey | '')[]

const clean = (c: Cell) =>
  normalize(String(c ?? ''))
    .replace(/[ºª]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

const byAlias = new Map(FIELDS.flatMap((f) => f.aliases.map((a) => [a, f.key] as const)))
const GENERIC_NOTES = new Set(['notas', 'nota', 'observaciones', 'comentarios', 'comentario', 'notes', 'comments'])

/** Propone a qué campo corresponde cada columna según su título. */
export function guessMapping(headers: Cell[]): Mapping {
  const used = new Set<FieldKey>()
  const map: Mapping = headers.map((h) => {
    const key = byAlias.get(clean(h).replace(/ (eur|euros)$/, ''))
    if (!key || used.has(key)) return ''
    used.add(key)
    return key
  })
  // Unas «Notas» a secas pertenecen a lo más concreto que haya en la tabla
  const notesKey: FieldKey = used.has('problem') || used.has('status') ? 'repairNotes' : used.has('type') || used.has('brand') ? 'applianceNotes' : 'clientNotes'
  headers.forEach((h, i) => {
    if (!map[i] && !used.has(notesKey) && GENERIC_NOTES.has(clean(h))) {
      map[i] = notesKey
      used.add(notesKey)
    }
  })
  return map
}

/** Fila de los títulos: la que más columnas reconoce entre las 10 primeras. */
export function findHeaderRow(rows: Cell[][]): number {
  let best = 0
  let bestScore = 0
  rows.slice(0, 10).forEach((r, i) => {
    const score = guessMapping(r).filter(Boolean).length
    if (score > bestScore) {
      best = i
      bestScore = score
    }
  })
  return best
}
