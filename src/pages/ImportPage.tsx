import { useMemo, useRef, useState } from 'react'
import type { RepairStatus } from '../types'
import { useData } from '../data/api'
import { saveFile } from '../lib/saveFile'
import { STATUSES, STATUS_LABEL } from '../lib/status'
import { buildImport, cellText, type ImportBatch } from '../lib/transfer/buildImport'
import { templateTable, toXlsx } from '../lib/transfer/exportData'
import { FIELDS, findHeaderRow, guessMapping, type FieldGroup, type FieldKey, type Mapping } from '../lib/transfer/fields'
import { readTableFile, type SheetData } from '../lib/transfer/readFile'
import { Icon } from '../components/Icon'
import { Button, Card, LinkButton, PageHeader, Section } from '../components/ui'

const GROUPS: FieldGroup[] = ['Cliente', 'Electrodoméstico', 'Reparación']
const REPAIR_FIELDS = new Set(FIELDS.filter((f) => f.group === 'Reparación').map((f) => f.key))

export function ImportPage() {
  const data = useData()
  const input = useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = useState('')
  const [sheets, setSheets] = useState<SheetData[]>([])
  const [active, setActive] = useState(0)
  const [doneSheets, setDoneSheets] = useState<number[]>([])
  const [headerRow, setHeaderRow] = useState(0)
  const [mapping, setMapping] = useState<Mapping>([])
  const [defaultStatus, setDefaultStatus] = useState<RepairStatus>('entregada')
  const [reading, setReading] = useState(false)
  const [error, setError] = useState('')
  const [progress, setProgress] = useState<number | null>(null)
  const [result, setResult] = useState<ImportBatch | null>(null)
  const [undone, setUndone] = useState(false)

  const sheet = sheets[active]

  function openSheet(list: SheetData[], index: number) {
    const width = Math.max(...list[index].rows.map((r) => r.length))
    const h = findHeaderRow(list[index].rows)
    setActive(index)
    setHeaderRow(h)
    setMapping(guessMapping(Array.from({ length: width }, (_, i) => list[index].rows[h][i] ?? null)))
    setResult(null)
    setUndone(false)
    setError('')
  }

  async function pick(file: File | undefined) {
    if (!file) return
    setReading(true)
    setError('')
    try {
      const list = await readTableFile(file)
      setSheets(list)
      setDoneSheets([])
      setFileName(file.name)
      openSheet(list, 0)
    } catch (e) {
      setSheets([])
      setError(e instanceof Error ? e.message : 'No se ha podido leer el archivo.')
    } finally {
      setReading(false)
    }
  }

  const { clients, appliances, repairs } = data
  const plan = useMemo(
    () => (sheet && !result && progress === null ? buildImport(sheet.rows.slice(headerRow + 1), sheet.numbers.slice(headerRow + 1), mapping, { clients, appliances, repairs }, defaultStatus) : null),
    [sheet, headerRow, mapping, clients, appliances, repairs, defaultStatus, result, progress],
  )
  const total = plan ? plan.batch.clients.length + plan.batch.appliances.length + plan.batch.repairs.length : 0
  const hasClient = mapping.includes('name') || mapping.includes('phone')
  const hasRepair = mapping.some((k) => k && REPAIR_FIELDS.has(k))

  async function run() {
    if (!plan || !total) return
    const batch = plan.batch
    setProgress(0)
    try {
      await data.importBatch(batch, (d, t) => setProgress(Math.round((d / t) * 100)))
      setResult(batch)
      setDoneSheets((d) => [...d, active])
    } catch {
      setError('No se ha podido completar la importación. Revisa la conexión y vuelve a intentarlo: lo que ya esté guardado no se repetirá.')
    } finally {
      setProgress(null)
    }
  }

  async function undo() {
    if (!result || !confirm('¿Quitar todo lo que se acaba de importar?')) return
    setProgress(0)
    try {
      await data.undoImport(result)
      setUndone(true)
      setDoneSheets((d) => d.filter((i) => i !== active))
    } catch {
      /* el aviso ya se muestra */
    } finally {
      setProgress(null)
    }
  }

  const pending = sheets.map((_, i) => i).filter((i) => !doneSheets.includes(i) && i !== active)

  return (
    <>
      <PageHeader title="Traer datos de otra app" subtitle={fileName || undefined} back />
      <div className="px-4 pb-6 md:px-0">
        <input
          ref={input}
          type="file"
          accept=".xlsx,.csv,.txt,.tsv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          hidden
          onChange={(e) => {
            pick(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        {error && <p role="alert" className="mb-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

        {!sheet && (
          <>
            <Card className="p-4">
              <ol className="list-decimal space-y-2 pl-5 text-slate-700">
                <li>En tu app de antes, busca <b>Exportar</b> y descarga un Excel o CSV.</li>
                <li>Elige ese archivo aquí.</li>
                <li>Revisa lo que se va a traer y confirma.</li>
              </ol>
              <Button icon="upload" disabled={reading} onClick={() => input.current?.click()} className="mt-4 h-14 w-full text-lg">
                {reading ? 'Leyendo…' : 'Elegir archivo'}
              </Button>
              <p className="mt-3 text-sm text-slate-500">Puede llevar clientes, electrodomésticos y reparaciones. Lo que ya tengas en Bolty no se repite.</p>
            </Card>
            <Section title="¿Tu app no exporta?">
              <Button variant="secondary" icon="download" className="w-full" onClick={async () => saveFile(await toXlsx([templateTable()]), 'plantilla-bolty.xlsx')}>
                Descargar plantilla de Excel
              </Button>
            </Section>
          </>
        )}

        {sheet && result && (
          <Card className="p-5 text-center">
            <div className={`mx-auto grid size-14 place-items-center rounded-full ${undone ? 'bg-slate-100 text-slate-500' : 'bg-emerald-50 text-emerald-600'}`}>
              <Icon name={undone ? 'x' : 'check'} className="size-7" />
            </div>
            <p className="mt-3 text-lg font-bold">{undone ? 'Importación deshecha' : 'Datos importados'}</p>
            <p className="mt-1 text-slate-600">{undone ? 'Se ha quitado todo lo que se había añadido.' : summary(result)}</p>
            {!undone && pending.length > 0 && (
              <Button className="mt-4 w-full" onClick={() => openSheet(sheets, pending[0])}>
                Seguir con «{sheets[pending[0]].name}»
              </Button>
            )}
            <LinkButton to="/clientes" variant={!undone && pending.length ? 'secondary' : 'primary'} className="mt-3 w-full">
              Ver clientes
            </LinkButton>
            {!undone && (
              <button onClick={undo} disabled={progress !== null} className="mt-3 h-11 px-4 text-sm font-semibold text-red-600">
                {progress !== null ? 'Quitando…' : 'Deshacer importación'}
              </button>
            )}
          </Card>
        )}

        {sheet && !result && (
          <>
            {sheets.length > 1 && (
              <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
                {sheets.map((s, i) => (
                  <button
                    key={i}
                    disabled={progress !== null}
                    onClick={() => openSheet(sheets, i)}
                    className={`h-10 shrink-0 rounded-full px-4 text-sm font-semibold ${i === active ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}
                  >
                    {doneSheets.includes(i) ? '✓ ' : ''}
                    {s.name}
                  </button>
                ))}
              </div>
            )}

            <Card className="p-4">
              {hasClient && plan ? (
                <>
                  <p className="font-semibold">{total ? 'Se va a añadir' : 'No hay nada nuevo que añadir'}</p>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                    {([['Clientes', plan.batch.clients.length], ['Equipos', plan.batch.appliances.length], ['Reparaciones', plan.batch.repairs.length]] as const).map(([label, n]) => (
                      <div key={label} className="rounded-xl bg-slate-50 py-3">
                        <div className="text-2xl font-bold tabular-nums">{n}</div>
                        <div className="text-xs text-slate-600">{label}</div>
                      </div>
                    ))}
                  </div>
                  {plan.repeated > 0 && <p className="mt-3 text-sm text-slate-500">{plan.repeated} {plan.repeated === 1 ? 'fila repetida: no se añade' : 'filas repetidas: no se añaden'}.</p>}
                  <Issues title={(n) => `${n} ${n === 1 ? 'fila no se puede' : 'filas no se pueden'} importar`} items={plan.skipped.map((s) => `Fila ${s.row}: ${s.reason}`)} />
                  <Issues title={(n) => `${n} ${n === 1 ? 'dato para revisar' : 'datos para revisar'}`} items={plan.warnings.map((w) => `Fila ${w.row}: ${w.text}`)} />
                </>
              ) : (
                <p className="text-slate-700">Indica abajo qué columna es el <b>nombre</b> o el <b>teléfono</b> del cliente para poder importar.</p>
              )}
              {hasRepair && plan && plan.batch.repairs.length > 0 && (
                <label className="mt-4 block text-sm font-medium text-slate-700">
                  Estado de las reparaciones que no lo indiquen
                  <Select value={defaultStatus} onChange={(v) => setDefaultStatus(v as RepairStatus)}>
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                    ))}
                  </Select>
                </label>
              )}
              <Button icon="check" disabled={!total || !hasClient || progress !== null} onClick={run} className="mt-4 h-14 w-full text-lg">
                {progress !== null ? `Importando… ${progress} %` : 'Importar'}
              </Button>
              <button disabled={progress !== null} onClick={() => input.current?.click()} className="mt-2 h-11 w-full text-sm font-semibold text-brand">
                Elegir otro archivo
              </button>
            </Card>

            <Section title="Columnas del archivo">
              <Card className="divide-y divide-slate-100">
                {mapping.map((value, i) => {
                  const example = sheet.rows.slice(headerRow + 1).map((r) => cellText(r[i] ?? null)).find(Boolean)
                  const header = cellText(sheet.rows[headerRow][i] ?? null)
                  if (!header && !example) return null
                  return (
                    <div key={i} className="px-4 py-3">
                      <div className="truncate font-medium">{header || `Columna ${i + 1}`}</div>
                      <div className="truncate text-sm text-slate-500">{example ? `Ej.: ${example}` : 'Vacía'}</div>
                      <Select
                        label={`Campo para ${header || `columna ${i + 1}`}`}
                        muted={!value}
                        value={value}
                        onChange={(v) => setMapping((m) => m.map((x, j) => (j === i ? (v as FieldKey | '') : x === v ? '' : x)))}
                      >
                        <option value="">No importar</option>
                        {GROUPS.map((g) => (
                          <optgroup key={g} label={g}>
                            {FIELDS.filter((f) => f.group === g).map((f) => (
                              <option key={f.key} value={f.key}>{f.label}</option>
                            ))}
                          </optgroup>
                        ))}
                      </Select>
                    </div>
                  )
                })}
              </Card>
              <p className="mt-2 px-1 text-xs text-slate-500">En Bolty los importes de las reparaciones van sin IVA. Si tu app los da con IVA, no los importes tal cual.</p>
            </Section>
          </>
        )}
      </div>
    </>
  )
}

function summary(b: ImportBatch) {
  const parts = [
    b.clients.length && `${b.clients.length} ${b.clients.length === 1 ? 'cliente' : 'clientes'}`,
    b.appliances.length && `${b.appliances.length} ${b.appliances.length === 1 ? 'electrodoméstico' : 'electrodomésticos'}`,
    b.repairs.length && `${b.repairs.length} ${b.repairs.length === 1 ? 'reparación' : 'reparaciones'}`,
  ].filter(Boolean)
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} y ${parts.at(-1)}` : String(parts[0] ?? '')
}

function Issues({ title, items }: { title: (n: number) => string; items: string[] }) {
  if (!items.length) return null
  return (
    <details className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <summary className="cursor-pointer font-semibold">{title(items.length)}</summary>
      <ul className="mt-2 space-y-1">
        {items.slice(0, 30).map((t, i) => (
          <li key={i} className="break-words">{t}</li>
        ))}
        {items.length > 30 && <li>… y {items.length - 30} más</li>}
      </ul>
    </details>
  )
}

function Select({ value, onChange, children, label, muted }: { value: string; onChange: (v: string) => void; children: React.ReactNode; label?: string; muted?: boolean }) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`mt-1.5 h-12 w-full rounded-xl bg-white px-3 ring-1 ring-slate-200 outline-none focus:ring-2 focus:ring-brand ${muted ? 'text-slate-400' : 'text-slate-900'}`}
    >
      {children}
    </select>
  )
}
