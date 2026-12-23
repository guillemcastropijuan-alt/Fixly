import { Link, useNavigate, useParams } from 'react-router-dom'
import type { Repair } from '../types'
import { useData, useLookup } from '../data/api'
import { stopIfExample } from '../data/mock'
import { useRepairDraft } from '../hooks/useRepairDraft'
import { repairTotal } from '../lib/payments'
import { activeWarranty, warrantyEnd } from '../lib/warranty'
import { buildReceiptPdf, receiptFileName } from '../lib/pdf/receipt'
import { NumberInput } from '../components/NumberInput'
import { VisitField } from '../components/VisitField'
import { WhatsAppButton } from '../components/WhatsAppButton'

import { formatDate, formatMoney } from '../lib/format'
import { StatusControl } from '../components/Status'
import { Icon } from '../components/Icon'
import { Card, EmptyState, Field, List, PageHeader, Section, TextArea, sectionLink } from '../components/ui'
import { QuoteRow } from '../components/QuoteRow'
import { RepairMedia } from '../components/RepairMedia'
import { useAttachments } from '../hooks/useAttachments'
import { blobToDataUrl } from '../lib/image'
import { SIGNATURE_FILE } from '../types'
import { PdfButton } from '../components/PdfButton'
import { loadPdfPhotos } from '../lib/pdf/photos'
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
  const { updateRepair, setRepairStatus, deleteRepair, company, quotes, repairs, hasAgenda, hasPayments } = useData()
  const navigate = useNavigate()
  const attachments = useAttachments(repair.id)
  const signature = attachments.items?.filter((x) => x.fileName === SIGNATURE_FILE).at(-1)
  const photos = (attachments.items ?? []).filter((x) => x.fileName !== SIGNATURE_FILE && x.mimeType !== 'application/pdf')
  const repairQuotes = quotes.filter((q) => q.repairId === repair.id).sort((x, y) => y.createdAt.localeCompare(x.createdAt))
  const { client, appliance } = useLookup()
  const c = client(repair.clientId)
  const a = appliance(repair.applianceId)

  // Guardado automático, con copia en el móvil si no hay cobertura
  const { draft, set, save, state } = useRepairDraft(repair)
  const warranty = repair.status === 'entregada' || !a ? undefined : activeWarranty(repairs, a.id, repair.id)
  const total = (Number(draft.laborCost) || 0) + (Number(draft.partsCost) || 0)
  const vatRate = company.defaultVat ?? 21
  const totalWithVat = repairTotal(draft, vatRate)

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
                <div className="truncate text-sm text-slate-500">{[c.address, c.city].filter(Boolean).join(', ')}</div>
              </Link>
              <a href={`tel:${c.phone.replace(/\s/g, '')}`} onClick={(e) => stopIfExample(c.id, e)} className="grid size-12 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-700 active:bg-emerald-100" aria-label={`Llamar a ${c.name}`}>
                <Icon name="phone" />
              </a>
              <WhatsAppButton client={c} appliance={a} repair={repair} />
            </div>
          )}
          {hasAgenda && <VisitField repair={repair} onChange={(visitAt) => updateRepair(repair.id, { visitAt }).catch(() => {})} />}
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

        {warranty && (
          <Link to={`/reparaciones/${warranty.id}`} className="mt-3 flex items-center gap-3 rounded-2xl bg-emerald-50 px-4 py-3 text-emerald-900 ring-1 ring-emerald-200">
            <Icon name="shield" className="size-5 shrink-0" />
            <span className="min-w-0 flex-1 text-sm">
              <b>Este equipo puede estar en garantía.</b> Se entregó con {warranty.reference} y la garantía acaba el {formatDate(warrantyEnd(warranty.deliveredAt!).toISOString())}.
            </span>
          </Link>
        )}
        {repair.status === 'entregada' && repair.deliveredAt && (
          <p className="mt-3 flex items-center gap-2 px-1 text-sm text-slate-600">
            <Icon name="shield" className="size-4 shrink-0" /> Garantía de la reparación hasta el {formatDate(warrantyEnd(repair.deliveredAt).toISOString())}
          </p>
        )}
        {state === 'pending' && (
          <p role="status" className="sticky top-20 z-10 mt-3 rounded-xl bg-amber-100 px-4 py-3 text-sm font-medium text-amber-900">
            Sin guardar todavía. Lo escrito sigue en este móvil y se volverá a intentar.
          </p>
        )}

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
                <NumberInput value={draft.laborCost} onChange={(n) => set('laborCost', n)} onBlur={save} />
              </Field>
              <Field label="Piezas (€)">
                <NumberInput value={draft.partsCost} onChange={(n) => set('partsCost', n)} onBlur={save} />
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
            {hasPayments && total > 0 && (
              <div className={`mt-4 flex items-center gap-2 rounded-xl py-1 pr-1 pl-4 ${repair.paidAt ? 'bg-emerald-50 text-emerald-900' : 'bg-slate-50 text-slate-700'}`}>
                <span className="min-w-0 flex-1 text-sm font-medium">{repair.paidAt ? `Cobrada el ${formatDate(repair.paidAt)}` : 'Sin cobrar'}</span>
                <button onClick={() => updateRepair(repair.id, { paidAt: repair.paidAt ? '' : new Date().toISOString() }).catch(() => {})} className={`h-11 shrink-0 rounded-lg px-4 text-sm font-semibold ${repair.paidAt ? 'text-emerald-800' : 'bg-emerald-700 text-white active:bg-emerald-800'}`}>
                  {repair.paidAt ? 'Deshacer' : 'Marcar cobrada'}
                </button>
              </div>
            )}
          </Card>
        </Section>

        <RepairMedia repairId={repair.id} attachments={attachments} />

        {c && a && (
          <div className="mt-6">
            <PdfButton
              label="Parte de trabajo (PDF)"
              title={`Parte de trabajo ${repair.reference}`}
              fileName={workOrderFileName(repair)}
              photos={photos.length}
              build={async (withPhotos) => {
                let sig: string | undefined
                if (signature) sig = await fetch(signature.url).then((r) => r.blob()).then(blobToDataUrl).catch(() => undefined)
                return buildWorkOrderPdf({ company, client: c, appliance: a, repair: { ...repair, ...draft, status: repair.status }, signature: sig, photos: withPhotos ? await loadPdfPhotos(photos) : [] })
              }}
              beforeGenerate={save}
            />
            <div className="mt-2">
              <PdfButton
                label="Resguardo de depósito (PDF)"
                title={`Resguardo ${repair.reference}`}
                fileName={receiptFileName(repair.reference)}
                build={() => buildReceiptPdf({ company, client: c, appliance: a, repair: { ...repair, ...draft } })}
                beforeGenerate={save}
              />
            </div>
            <p className="mt-2 px-1 text-xs text-slate-500">
              {company.taxId && company.address ? (
                'El resguardo es para cuando te llevas el aparato.'
              ) : (
                <>Faltan tu NIF o tu dirección en los documentos. <Link to="/ajustes" className="font-semibold text-brand">Añadirlos</Link></>
              )}
            </p>
          </div>
        )}

        <Section title={`Presupuestos (${repairQuotes.length})`} action={<Link to={`/presupuestos/nuevo?reparacion=${repair.id}`} className={sectionLink}>Crear</Link>}>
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
