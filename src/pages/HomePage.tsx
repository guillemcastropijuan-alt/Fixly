import { Link } from 'react-router-dom'
import { useData, useLookup } from '../data/api'
import { dayKey, todayKey, formatTime, formatVisit, openVisits } from '../lib/visits'
import { formatMoney } from '../lib/format'
import { isUnpaid, sumTotals } from '../lib/payments'
import { IN_PROGRESS } from '../lib/status'
import { Icon } from '../components/Icon'
import { RepairRow } from '../components/RepairRow'
import { LinkButton, List, PageHeader, Section, sectionLink } from '../components/ui'

function greeting() {
  const h = new Date().getHours()
  if (h < 14) return 'Buenos días'
  if (h < 21) return 'Buenas tardes'
  return 'Buenas noches'
}

export function HomePage() {
  const { repairs, company, quotes, hasAgenda, hasPayments } = useData()
  const unpaid = hasPayments ? repairs.filter(isUnpaid) : []
  const { client } = useLookup()
  const today = todayKey()
  const visits = openVisits(repairs)
  const todayVisits = visits.filter((r) => dayKey(new Date(r.visitAt!)) === today)
  const nextVisit = visits.find((r) => new Date(r.visitAt!) >= new Date())
  const awaiting = quotes.filter((q) => q.status === 'enviado').length
  const drafts = quotes.filter((q) => q.status === 'borrador').length

  const pending = repairs.filter((r) => r.status === 'pendiente').length
  const inProgress = repairs.filter((r) => IN_PROGRESS.includes(r.status)).length
  const finished = repairs.filter((r) => r.status === 'finalizada').length
  const latest = [...repairs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5)

  const stats = [
    { label: 'Pendientes', value: pending, filter: 'pendientes', tone: 'text-amber-600' },
    { label: 'En curso', value: inProgress, filter: 'en-curso', tone: 'text-indigo-600' },
    { label: 'Finalizadas', value: finished, filter: 'finalizadas', tone: 'text-emerald-600' },
  ]

  return (
    <>
      <PageHeader title={greeting()} subtitle={company.name} />
      <div className="px-4 md:px-0">
        <div className="mt-2 grid grid-cols-3 gap-2.5">
          {stats.map((s) => (
            <Link
              key={s.label}
              to={`/reparaciones?filtro=${s.filter}`}
              className="rounded-2xl bg-white p-3.5 ring-1 ring-slate-200/80 active:bg-slate-50"
            >
              <div className={`text-3xl font-bold tabular-nums ${s.tone}`}>{s.value}</div>
              <div className="mt-0.5 text-[0.8rem] font-medium text-slate-600">{s.label}</div>
            </Link>
          ))}
        </div>

        <LinkButton to="/reparaciones/nueva" icon="plus" className="mt-4 h-14 w-full text-lg">
          Nueva reparación
        </LinkButton>

        {hasAgenda && (
          <Link to="/agenda" className="mt-3 flex items-center gap-3 rounded-2xl bg-white px-4 py-3.5 ring-1 ring-slate-200/80 active:bg-slate-50">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-brand">
              <Icon name="calendar" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{todayVisits.length ? `Hoy: ${todayVisits.length} ${todayVisits.length === 1 ? 'visita' : 'visitas'}` : 'Agenda'}</span>
              <span className="block truncate text-sm text-slate-500">
                {nextVisit ? `Siguiente: ${dayKey(new Date(nextVisit.visitAt!)) === today ? formatTime(nextVisit.visitAt!) : formatVisit(nextVisit.visitAt!)} · ${client(nextVisit.clientId)?.name ?? ''}` : 'Sin visitas próximas'}
              </span>
            </span>
            <Icon name="chevronRight" className="size-5 text-slate-300" />
          </Link>
        )}

        {unpaid.length > 0 && (
          <Link to="/reparaciones?filtro=por-cobrar" className="mt-3 flex items-center gap-3 rounded-2xl bg-white px-4 py-3.5 ring-1 ring-slate-200/80 active:bg-slate-50">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-lg font-bold text-amber-700">€</span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">Por cobrar: {formatMoney(sumTotals(unpaid, company.defaultVat ?? 21))}</span>
              <span className="block truncate text-sm text-slate-500">{unpaid.length} {unpaid.length === 1 ? 'reparación terminada' : 'reparaciones terminadas'}</span>
            </span>
            <Icon name="chevronRight" className="size-5 text-slate-300" />
          </Link>
        )}

        <Link to="/presupuestos" className="mt-3 flex items-center gap-3 rounded-2xl bg-white px-4 py-3.5 ring-1 ring-slate-200/80 active:bg-slate-50">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-brand">
            <Icon name="file" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-medium">Presupuestos</span>
            <span className="block truncate text-sm text-slate-500">
              {awaiting ? `${awaiting} esperando respuesta` : 'Ninguno esperando respuesta'}
              {drafts ? ` · ${drafts} en borrador` : ''}
            </span>
          </span>
          <Icon name="chevronRight" className="size-5 text-slate-300" />
        </Link>

        <Section
          title="Últimas reparaciones"
          action={
            <Link to="/reparaciones" className={sectionLink}>
              Ver todas <Icon name="chevronRight" className="size-4" />
            </Link>
          }
        >
          <List>
            {latest.map((r) => (
              <RepairRow key={r.id} repair={r} />
            ))}
          </List>
        </Section>
      </div>
    </>
  )
}
