import { Link } from 'react-router-dom'
import type { Repair } from '../types'
import { useData, useLookup } from '../data/api'
import { dayKey, todayKey, dayLabel, formatTime, openVisits } from '../lib/visits'
import { Icon } from '../components/Icon'
import { StatusBadge } from '../components/Status'
import { EmptyState, List, PageHeader, Section } from '../components/ui'

export function AgendaPage() {
  const { repairs, hasAgenda } = useData()
  const visits = openVisits(repairs)
  const today = todayKey()
  const late = visits.filter((r) => dayKey(new Date(r.visitAt!)) < today)
  const days = new Map<string, Repair[]>()
  for (const r of visits) {
    const k = dayKey(new Date(r.visitAt!))
    if (k >= today) days.set(k, [...(days.get(k) ?? []), r])
  }
  return (
    <>
      <PageHeader title="Agenda" back />
      <div className="px-4 pb-6 md:px-0">
        {!hasAgenda && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">La agenda todavía no está activada en la base de datos.</p>}
        {hasAgenda && !visits.length && <EmptyState icon="calendar" title="No hay visitas" text="Abre una reparación y ponle día y hora en «Visita»." />}
        {late.length > 0 && (
          <Section title={`Pasadas sin terminar (${late.length})`}>
            <List>{late.map((r) => <VisitRow key={r.id} repair={r} showDay />)}</List>
          </Section>
        )}
        {[...days].map(([k, list]) => (
          <Section key={k} title={dayLabel(new Date(list[0].visitAt!))}>
            <List>{list.map((r) => <VisitRow key={r.id} repair={r} />)}</List>
          </Section>
        ))}
      </div>
    </>
  )
}

function VisitRow({ repair, showDay }: { repair: Repair; showDay?: boolean }) {
  const { client, applianceLabel } = useLookup()
  const c = client(repair.clientId)
  const address = [c?.address, [c?.postalCode, c?.city].filter(Boolean).join(' ')].filter(Boolean).join(', ')
  return (
    <div className="flex items-center">
      <Link to={`/reparaciones/${repair.id}`} className="flex min-w-0 flex-1 gap-3 py-3 pl-4 active:bg-slate-50">
        <div className="w-14 shrink-0 font-bold tabular-nums">
          {formatTime(repair.visitAt!)}
          {showDay && <div className="text-xs font-medium text-slate-500">{new Date(repair.visitAt!).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}</div>}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">{c?.name ?? 'Cliente'}</div>
          <div className="truncate text-sm text-slate-500">{applianceLabel(repair.applianceId)} · {repair.problem}</div>
          {address && <div className="truncate text-sm text-slate-500">{address}</div>}
          <div className="mt-1.5"><StatusBadge status={repair.status} /></div>
        </div>
      </Link>
      {address && (
        <a href={`https://maps.google.com/?q=${encodeURIComponent(address)}`} target="_blank" rel="noreferrer" className="mx-2 grid size-12 shrink-0 place-items-center rounded-full text-brand active:bg-blue-50" aria-label={`Cómo llegar a casa de ${c?.name}`}>
          <Icon name="pin" />
        </a>
      )}
    </div>
  )
}
