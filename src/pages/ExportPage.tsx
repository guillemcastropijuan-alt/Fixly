import { useState } from 'react'
import { useData } from '../data/api'
import { saveFile } from '../lib/saveFile'
import { exportTables, toCsv, toXlsx } from '../lib/transfer/exportData'
import { isoDay } from '../lib/transfer/buildImport'
import { Icon } from '../components/Icon'
import { Button, Card, PageHeader, Section } from '../components/ui'

const FILE_NAMES: Record<string, string> = {
  Clientes: 'clientes',
  Electrodomésticos: 'electrodomesticos',
  Reparaciones: 'reparaciones',
  Presupuestos: 'presupuestos',
  Conceptos: 'conceptos-presupuestos',
}

export function ExportPage() {
  const data = useData()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const tables = exportTables(data)
  const [today] = useState(() => isoDay(new Date()))

  async function excel() {
    setBusy(true)
    setError('')
    try {
      saveFile(await toXlsx(tables), `bolty-datos-${today}.xlsx`)
    } catch {
      setError('No se ha podido crear el Excel. Prueba con los CSV de abajo.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader title="Descargar mis datos" back />
      <div className="px-4 pb-6 md:px-0">
        <Card className="p-4">
          <p className="font-semibold">Todo en un Excel</p>
          <p className="mt-1 text-sm text-slate-600">Los datos son tuyos: úsalo como copia de seguridad o para pasarte a otro programa.</p>
          <ul className="mt-3 space-y-1 text-sm text-slate-600">
            {tables.slice(0, 4).map((t) => (
              <li key={t.name} className="flex justify-between">
                <span>{t.name}</span>
                <span className="font-semibold tabular-nums text-slate-900">{t.rows.length}</span>
              </li>
            ))}
          </ul>
          {error && <p className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          <Button icon="download" disabled={busy} onClick={excel} className="mt-4 h-14 w-full text-lg">
            {busy ? 'Preparando…' : 'Descargar Excel'}
          </Button>
          <p className="mt-3 text-xs text-slate-500">Las fotos y las firmas no van en el Excel. Guárdalas desde cada reparación.</p>
        </Card>

        <Section title="Por separado, en CSV">
          <Card className="divide-y divide-slate-100 overflow-hidden">
            {tables.map((t) => (
              <button key={t.name} onClick={() => saveFile(toCsv(t), `bolty-${FILE_NAMES[t.name]}-${today}.csv`)} className="flex min-h-14 w-full items-center justify-between px-4 text-left active:bg-slate-50">
                <span className="font-medium">{t.name === 'Conceptos' ? 'Conceptos de presupuestos' : t.name}</span>
                <Icon name="download" className="size-5 text-brand" />
              </button>
            ))}
          </Card>
          <p className="mt-2 px-1 text-xs text-slate-500">Algunos programas solo admiten este formato.</p>
        </Section>
      </div>
    </>
  )
}
