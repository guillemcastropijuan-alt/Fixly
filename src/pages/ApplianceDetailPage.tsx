import { Link, useParams } from 'react-router-dom'
import { useData, useLookup } from '../data/api'
import { formatDate, formatMoney } from '../lib/format'
import { RepairRow } from '../components/RepairRow'
import { Card, EmptyState, HeaderLink, InfoRow, LinkButton, List, PageHeader, Section } from '../components/ui'

export function ApplianceDetailPage() {
  const { id } = useParams()
  const { appliances, repairs } = useData()
  const { client } = useLookup()
  const a = appliances.find((x) => x.id === id)

  if (!a) {
    return (
      <>
        <PageHeader title="Electrodoméstico" back />
        <EmptyState icon="appliance" title="No se ha encontrado el equipo" />
      </>
    )
  }

  const owner = client(a.clientId)
  const history = repairs.filter((r) => r.applianceId === a.id).sort((x, y) => y.createdAt.localeCompare(x.createdAt))
  const spent = history.reduce((sum, r) => sum + r.laborCost + r.partsCost, 0)

  return (
    <>
      <PageHeader title={`${a.type} ${a.brand}`} subtitle={a.model} back action={<HeaderLink to={`/electrodomesticos/${a.id}/editar`} icon="edit" label="Editar electrodoméstico" />} />
      <div className="px-4 md:px-0">
        <Card className="divide-y divide-slate-100">
          {owner && (
            <Link to={`/clientes/${owner.id}`} className="block active:bg-slate-50">
              <InfoRow icon="users" label="Cliente">{owner.name}</InfoRow>
            </Link>
          )}
          <div className="grid grid-cols-2 divide-x divide-slate-100">
            <InfoRow label="Marca">{a.brand}</InfoRow>
            <InfoRow label="Modelo">{a.model || '—'}</InfoRow>
          </div>
          <div className="grid grid-cols-2 divide-x divide-slate-100">
            <InfoRow label="Nº de serie">{a.serialNumber || '—'}</InfoRow>
            <InfoRow label="Fecha de compra">{a.purchaseDate ? formatDate(a.purchaseDate) : '—'}</InfoRow>
          </div>
          {a.notes && <InfoRow icon="file" label="Información adicional">{a.notes}</InfoRow>}
        </Card>

        <LinkButton to={`/reparaciones/nueva?cliente=${a.clientId}&equipo=${a.id}`} icon="plus" className="mt-4 w-full">
          Nueva reparación de este equipo
        </LinkButton>

        <Section title={`Historial (${history.length})`} action={history.length ? <span className="text-sm text-slate-500">Total {formatMoney(spent)}</span> : undefined}>
          {history.length ? (
            <List>
              {history.map((r) => (
                <RepairRow key={r.id} repair={r} showClient={false} />
              ))}
            </List>
          ) : (
            <Card><EmptyState icon="wrench" title="Sin reparaciones todavía" /></Card>
          )}
        </Section>
      </div>
    </>
  )
}
