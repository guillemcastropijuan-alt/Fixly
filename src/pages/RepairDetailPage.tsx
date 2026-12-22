import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { Repair } from '../types'
import { useData, useLookup, type RepairPatch } from '../data/api'

const EDITABLE = ['problem', 'diagnosis', 'workDone', 'parts', 'laborCost', 'partsCost', 'internalNotes'] as const
import { formatDate, formatMoney } from '../lib/format'
import { StatusControl } from '../components/Status'
import { Icon } from '../components/Icon'
import { Card, EmptyState, Field, List, PageHeader, Section, TextArea, TextInput } from '../components/ui'
import { QuoteRow } from '../components/QuoteRow'
import { RepairMedia } from '../components/RepairMedia'
import { useAttachments } from '../hooks/useAttachments'
import { blobToDataUrl } from '../lib/image'
import { SIGNATURE_FILE } from '../types'
import { PdfButton } from '../components/PdfButton'
import { buildWorkOrderPdf, workOrderFileName } from '../lib/pdf/workOrder'

export function RepairDetailPage() {
  const { id } = useParams()
  const { repairs } = useData()
  const repair = repairs.find((r) => r.id === id)
  if (!repair) {
    return (
      <>
        <PageHeader title="Reparación" back />
        <EmptyState icon="wrench" title="No se ha encontrado la reparación" />
      </>
    )
  }
  // key: si cambia la reparación, el formulario se reinicia con sus datos
  return <RepairDetail key={repair.id} repair={repair} />
}

function RepairDetail({ repair }: { repair: Repair }) {
  const { updateRepair, setRepairStatus, deleteRepair, company, quotes } = useData()
  const navigate = useNavigate()
  const attachments = useAttachments(repair.id)
  const signature = attachments.items?.find((x) => x.fileName === SIGNATURE_FILE)
  const repairQuotes = quotes.filter((q) => q.repairId === repair.id).sort((x, y) => y.createdAt.localeCompare(x.createdAt))
  const { client, appliance } = useLookup()
  const c = client(repair.clientId)
  const a = appliance(repair.applianceId)

  // Borrador local; se guarda al salir de cada campo (sin botón "Guardar").
  const [draft, setDraft] = useState(repair)
  const set = <K extends keyof Repair>(key: K, value: Repair[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const save = () => {
    const patch: RepairPatch = {}
    for (const k of EDITABLE) if (draft[k] !== repair[k]) Object.assign(patch, { [k]: draft[k] })
    if (Object.keys(patch).length) updateRepair(repair.id, patch).catch(() => {})
  }
  const total = (Number(draft.laborCost) || 0) + (Number(draft.partsCost) || 0)
  const vatRate = company.defaultVat ?? 21
  const totalWithVat = Math.round(total * (1 + vatRate / 100) * 100) / 100

  return (
    <>
      <PageHeader title={repair.reference} subtitle={formatDate(repair.createdAt)} back />
      <div className="px-4 md:px-0">
        <StatusControl status={repair.status} onChange={(s) => setRepairStatus(repair.id, s).catch(() => {})} />

        <Card className="mt-4 divide-y divide-slate-100">
          {c && (
            <div className="flex items-center gap-3 px-4 py-3">
              <Link to={`/clientes/${c.id}`} className="min-w-0 flex-1">
                <div className="text-xs font-medium text-slate-500">Cliente</div>
                <div className="truncate font-medium">{c.name}</div>
                <div className="truncate text-sm text-slate-500">{c.address}, {c.city}</div>
              </Link>
              <a href={`tel:${c.phone.replace(/\s/g, '')}`} className="grid size-12 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-700 active:bg-emerald-100" aria-label={`Llamar a ${c.name}`}>
                <Icon name="phone" />
              </a>
            </div>
          )}
          {a && (
            <Link to={`/electrodomesticos/${a.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-slate-50">
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium text-slate-500">Electrodoméstico</div>
                <div className="truncate font-medium">{a.type} {a.brand}</div>
                <div className="truncate text-sm text-slate-500">{a.model}{a.serialNumber ? ` · S/N ${a.serialNumber}` : ''}</div>
              </div>
              <Icon name="chevronRight" className="size-5 text-slate-300" />
            </Link>
          )}
        </Card>

        <Section title="Trabajo">
          <Card className="space-y-4 p-4">
            <Field label="Problema">
              <TextArea value={draft.problem} onChange={(e) => set('problem', e.target.value)} onBlur={save} />
            </Field>
            <Field label="Diagnóstico">
              <TextArea value={draft.diagnosis ?? ''} onChange={(e) => set('diagnosis', e.target.value)} onBlur={save} placeholder="¿Qué le pasa?" />
            </Field>
            <Field label="Trabajo realizado">
              <TextArea value={draft.workDone ?? ''} onChange={(e) => set('workDone', e.target.value)} onBlur={save} placeholder="¿Qué se ha hecho?" />
            </Field>
            <Field label="Piezas utilizadas">
              <TextArea rows={2} value={draft.parts ?? ''} onChange={(e) => set('parts', e.target.value)} onBlur={save} placeholder="Ej.: bomba de desagüe, junta…" />
            </Field>
          </Card>
        </Section>

        <Section title="Importe">
          <Card className="p-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Mano de obra (€)">
                <TextInput type="number" inputMode="decimal" min={0} step="0.01" value={draft.laborCost} onChange={(e) => set('laborCost', Number(e.target.value))} onBlur={save} />
              </Field>
              <Field label="Piezas (€)">
                <TextInput type="number" inputMode="decimal" min={0} step="0.01" value={draft.partsCost} onChange={(e) => set('partsCost', Number(e.target.value))} onBlur={save} />
              </Field>
            </div>
            <div className="mt-4 space-y-1 border-t border-slate-100 pt-3">
              <div className="flex items-baseline justify-between text-sm text-slate-500">
                <span>Sin IVA</span>
                <span className="tabular-nums">{formatMoney(total)}</span>
              </div>
              <div className="flex items-baseline justify-between">
                <span className="font-medium text-slate-600">Total con IVA ({vatRate} %)</span>
                <span className="text-2xl font-bold tabular-nums">{formatMoney(totalWithVat)}</span>
              </div>
            </div>
          </Card>
        </Section>

        <RepairMedia repairId={repair.id} attachments={attachments} />

        {c && a && (
          <div className="mt-6">
            <PdfButton
              label="Parte de trabajo (PDF)"
              title={`Parte de trabajo ${repair.reference}`}
              fileName={workOrderFileName(repair)}
              build={async () => {
                let sig: string | undefined
                if (signature) sig = await fetch(signature.url).then((r) => r.blob()).then(blobToDataUrl).catch(() => undefined)
                return buildWorkOrderPdf({ company, client: c, appliance: a, repair: { ...repair, ...draft, status: repair.status }, signature: sig })
              }}
              beforeGenerate={save}
            />
          </div>
        )}

        <Section title={`Presupuestos (${repairQuotes.length})`} action={<Link to={`/presupuestos/nuevo?reparacion=${repair.id}`} className="text-sm font-medium text-brand">Crear</Link>}>
          {repairQuotes.length ? (
            <List>
              {repairQuotes.map((q) => (
                <QuoteRow key={q.id} quote={q} showClient={false} />
              ))}
            </List>
          ) : (
            <Link to={`/presupuestos/nuevo?reparacion=${repair.id}`} className="flex h-12 items-center justify-center gap-2 rounded-xl bg-white font-semibold text-brand ring-1 ring-slate-200 active:bg-blue-50">
              <Icon name="plus" className="size-5" /> Crear presupuesto
            </Link>
          )}
        </Section>

        <Section title="Notas internas">
          <Card className="p-4">
            <TextArea value={draft.internalNotes ?? ''} onChange={(e) => set('internalNotes', e.target.value)} onBlur={save} placeholder="Solo las ves tú. No salen en los documentos." />
          </Card>
        </Section>

        <button
          onClick={async () => {
            if (!confirm(`¿Borrar la reparación ${repair.reference}? Sus presupuestos se conservan. No se puede deshacer.`)) return
            try {
              await deleteRepair(repair.id)
              navigate('/reparaciones', { replace: true })
            } catch {
              /* el aviso ya se muestra */
            }
          }}
          className="mt-8 mb-2 h-11 w-full rounded-xl text-sm font-semibold text-red-600 active:bg-red-50"
        >
          Borrar reparación
        </button>
      </div>
    </>
  )
}
