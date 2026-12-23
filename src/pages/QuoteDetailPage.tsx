import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { Quote, QuoteItem, QuoteItemKind } from '../types'
import { useData, useLookup, type QuotePatch } from '../data/api'
import { formatDate, formatMoney, uid } from '../lib/format'
import { ITEM_KIND_LABEL, QUOTE_STATUSES, QUOTE_STATUS_LABEL, QUOTE_STATUS_STYLE, itemAmount, quoteToRepairCosts, quoteTotals } from '../lib/quotes'
import { buildQuotePdf, quoteFileName } from '../lib/pdf/quote'
import { Icon } from '../components/Icon'
import { NumberInput } from '../components/NumberInput'
import { PdfButton } from '../components/PdfButton'
import { Button, Card, EmptyState, Field, goBack, PageHeader, Section, TextArea, TextInput } from '../components/ui'

export function QuoteDetailPage() {
  const { id } = useParams()
  const { quotes } = useData()
  const quote = quotes.find((q) => q.id === id)
  if (!quote) {
    return (
      <>
        <PageHeader title="Presupuesto" back />
        <EmptyState icon="file" title="No se ha encontrado el presupuesto" />
      </>
    )
  }
  return <QuoteEditor key={quote.id} quote={quote} />
}

type Draft = Pick<Quote, 'description' | 'vatRate' | 'items'>
const draftOf = (q: Quote): Draft => ({ description: q.description, vatRate: q.vatRate, items: q.items })
const same = (a: Draft, b: Draft) => JSON.stringify(a) === JSON.stringify(b)

const QUICK_ADD: { kind: QuoteItemKind; concept: string; label: string }[] = [
  { kind: 'mano_obra', concept: 'Mano de obra', label: 'Mano de obra' },
  { kind: 'pieza', concept: '', label: 'Pieza' },
  { kind: 'otro', concept: 'Desplazamiento', label: 'Desplazamiento' },
]

function QuoteEditor({ quote }: { quote: Quote }) {
  const { company, repairs, updateQuote, deleteQuote, updateRepair } = useData()
  const { client, appliance } = useLookup()
  const navigate = useNavigate()
  const c = client(quote.clientId)
  const repair = repairs.find((r) => r.id === quote.repairId)
  const a = repair ? appliance(repair.applianceId) : undefined

  // Borrador local con guardado automático (medio segundo después de dejar de escribir).
  const [draft, setDraft] = useState<Draft>(() => draftOf(quote))
  const saved = useRef<Draft>(draftOf(quote))
  const pending = useRef<QuotePatch | null>(null)

  useEffect(() => {
    if (same(draft, saved.current)) return
    pending.current = draft
    const t = setTimeout(() => {
      saved.current = draft
      pending.current = null
      updateQuote(quote.id, draft).catch(() => {})
    }, 600)
    return () => clearTimeout(t)
  }, [draft, quote.id, updateQuote])

  // Si se sale de la pantalla con cambios sin guardar, se guardan igualmente
  useEffect(
    () => () => {
      if (pending.current) updateQuote(quote.id, pending.current).catch(() => {})
    },
    [quote.id, updateQuote],
  )
  // Y si se cambia de app o se bloquea el móvil a media frase
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState !== 'hidden' || !pending.current) return
      saved.current = { ...saved.current, ...pending.current }
      updateQuote(quote.id, pending.current).catch(() => {})
      pending.current = null
    }
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [quote.id, updateQuote])

  const flush = () => {
    if (!same(draft, saved.current)) {
      saved.current = draft
      pending.current = null
      updateQuote(quote.id, draft).catch(() => {})
    }
  }

  const setItem = (id: string, patch: Partial<QuoteItem>) =>
    setDraft((d) => ({ ...d, items: d.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }))
  const addItem = (kind: QuoteItemKind, concept: string) =>
    setDraft((d) => ({ ...d, items: [...d.items, { id: uid(), kind, concept, quantity: 1, unitPrice: 0 }] }))
  const removeItem = (id: string) => setDraft((d) => ({ ...d, items: d.items.filter((i) => i.id !== id) }))

  const totals = quoteTotals(draft)
  const costs = quoteToRepairCosts(draft)
  const repairHasCosts = repair && repair.laborCost === costs.laborCost && repair.partsCost === costs.partsCost
  const current = { ...quote, ...draft }

  return (
    <>
      <PageHeader title={quote.reference} subtitle={formatDate(quote.issuedOn)} back />
      <div className="px-4 pb-6 md:px-0">
        {/* Estado */}
        <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-slate-200/70 p-1">
          {QUOTE_STATUSES.map((s) => (
            <button
              key={s}
              onClick={() => updateQuote(quote.id, { status: s }).catch(() => {})}
              className={`flex h-11 items-center justify-center gap-1.5 rounded-lg text-[0.8rem] font-semibold ${
                quote.status === s ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              {quote.status === s && <span className={`size-2 rounded-full ${QUOTE_STATUS_STYLE[s].dot}`} />}
              {QUOTE_STATUS_LABEL[s]}
            </button>
          ))}
        </div>

        {quote.status === 'aceptado' && repair && draft.items.length > 0 && !repairHasCosts && (
          <Card className="mt-3 bg-emerald-50 p-4 ring-emerald-200">
            <p className="font-semibold text-emerald-900">Presupuesto aceptado</p>
            <p className="mt-1 text-sm text-emerald-800">
              ¿Pasar los importes a la reparación {repair.reference}? Mano de obra {formatMoney(costs.laborCost)} · Piezas {formatMoney(costs.partsCost)}.
            </p>
            <Button
              className="mt-3 h-11 w-full bg-emerald-700 text-sm active:bg-emerald-800"
              onClick={() => {
                flush()
                updateRepair(repair.id, costs).catch(() => {})
              }}
            >
              Pasar importes a la reparación
            </Button>
          </Card>
        )}

        {/* Cliente y reparación */}
        <Card className="mt-4 divide-y divide-slate-100">
          {c && (
            <Link to={`/clientes/${c.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-slate-50">
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium text-slate-500">Cliente</div>
                <div className="truncate font-medium">{c.name}</div>
              </div>
              <Icon name="chevronRight" className="size-5 text-slate-300" />
            </Link>
          )}
          {repair && (
            <Link to={`/reparaciones/${repair.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-slate-50">
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium text-slate-500">Reparación</div>
                <div className="truncate font-medium">
                  {repair.reference}
                  {a ? ` · ${a.type} ${a.brand}` : ''}
                </div>
              </div>
              <Icon name="chevronRight" className="size-5 text-slate-300" />
            </Link>
          )}
        </Card>

        <Section title="Trabajos">
          <Card className="p-4">
            <TextArea
              value={draft.description}
              onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
              placeholder="Descripción de los trabajos que se van a hacer"
            />
          </Card>
        </Section>

        <Section title="Conceptos">
          <div className="space-y-2.5">
            {draft.items.map((item) => (
              <Card key={item.id} className="p-3.5">
                <div className="mb-2.5 flex items-center gap-1.5">
                  {(Object.keys(ITEM_KIND_LABEL) as QuoteItemKind[]).map((k) => (
                    <button
                      key={k}
                      onClick={() => setItem(item.id, { kind: k })}
                      className={`h-10 rounded-full px-3 text-xs font-semibold ${item.kind === k ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}
                    >
                      {ITEM_KIND_LABEL[k]}
                    </button>
                  ))}
                  <button onClick={() => removeItem(item.id)} className="ml-auto grid size-10 shrink-0 place-items-center rounded-full text-slate-500 active:bg-red-50 active:text-red-600" aria-label="Quitar concepto">
                    <Icon name="x" className="size-5" />
                  </button>
                </div>
                <TextInput value={item.concept} onChange={(e) => setItem(item.id, { concept: e.target.value })} placeholder="Concepto" />
                <div className="mt-2.5 grid grid-cols-[5rem_1fr_auto] items-end gap-2.5">
                  <Field label="Cant.">
                    <NumberInput empty={1} value={item.quantity} onChange={(n) => setItem(item.id, { quantity: n })} />
                  </Field>
                  <Field label="Precio (€)">
                    <NumberInput value={item.unitPrice} onChange={(n) => setItem(item.id, { unitPrice: n })} />
                  </Field>
                  <div className="pb-3 text-right font-semibold tabular-nums">{formatMoney(itemAmount(item))}</div>
                </div>
              </Card>
            ))}
            {!draft.items.length && <p className="px-1 text-sm text-slate-500">Añade lo que vas a cobrar:</p>}
            <div className="flex flex-wrap gap-2">
              {QUICK_ADD.map((q) => (
                <button key={q.label} onClick={() => addItem(q.kind, q.concept)} className="flex h-12 flex-auto items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-white px-3 text-sm font-semibold text-brand ring-1 ring-slate-200 active:bg-blue-50">
                  <Icon name="plus" className="size-4" />
                  {q.label}
                </button>
              ))}
            </div>
          </div>
        </Section>

        <Section title="Importe">
          <Card className="p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-600">Base imponible</span>
              <span className="tabular-nums">{formatMoney(totals.base)}</span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-slate-600">
                IVA
                <NumberInput max={100} value={draft.vatRate} onChange={(n) => setDraft((d) => ({ ...d, vatRate: n }))} className="!h-10 w-20 text-center" />
                %
              </label>
              <span className="tabular-nums">{formatMoney(totals.vat)}</span>
            </div>
            <div className="mt-3 flex items-baseline justify-between border-t border-slate-100 pt-3">
              <span className="font-medium text-slate-600">Total</span>
              <span className="text-2xl font-bold tabular-nums">{formatMoney(totals.total)}</span>
            </div>
          </Card>
        </Section>

        {c && (
          <div className="mt-6">
            <PdfButton
              label="Presupuesto (PDF)"
              title={`Presupuesto ${quote.reference}`}
              fileName={quoteFileName(quote)}
              build={() => buildQuotePdf({ company, client: c, appliance: a, quote: current })}
              beforeGenerate={flush}
            />
          </div>
        )}

        <button
          onClick={async () => {
            if (!confirm(`¿Borrar el presupuesto ${quote.reference}? No se puede deshacer.`)) return
            pending.current = null
            try {
              await deleteQuote(quote.id)
              goBack(navigate)
            } catch {
              /* el aviso ya se muestra */
            }
          }}
          className="mt-8 h-11 w-full rounded-xl text-sm font-semibold text-red-600 active:bg-red-50"
        >
          Borrar presupuesto
        </button>
      </div>
    </>
  )
}
