import { Link, useParams } from 'react-router-dom'
import { useData } from '../data/api'
import { stopIfExample } from '../data/mock'
import { Icon } from '../components/Icon'
import { RepairRow } from '../components/RepairRow'
import { QuoteRow } from '../components/QuoteRow'
import { Card, EmptyState, HeaderLink, InfoRow, LinkButton, List, ListRow, PageHeader, Section } from '../components/ui'

export function ClientDetailPage() {
  const { id } = useParams()
  const { clients, appliances, repairs, quotes } = useData()
  const client = clients.find((c) => c.id === id)

  if (!client) {
    return (
      <>
        <PageHeader title="Cliente" back />
        <EmptyState icon="users" title="No se ha encontrado el cliente" />
      </>
    )
  }

  const own = appliances.filter((a) => a.clientId === client.id)
  const clientQuotes = client ? quotes.filter((q) => q.clientId === client.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : []
  const history = repairs.filter((r) => r.clientId === client.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const tel = client.phone.replace(/\s/g, '')
  const mapsUrl = `https://maps.google.com/?q=${encodeURIComponent(`${client.address}, ${client.postalCode} ${client.city}`)}`

  return (
    <>
      <PageHeader title={client.name} back action={<HeaderLink to={`/clientes/${client.id}/editar`} icon="edit" label="Editar cliente" />} />
      <div className="px-4 md:px-0">
        <div className="grid grid-cols-2 gap-2.5">
          <a href={`tel:${tel}`} onClick={(e) => stopIfExample(client.id, e)} className="flex h-12 items-center justify-center gap-2 rounded-xl bg-emerald-600 font-semibold text-white active:bg-emerald-700">
            <Icon name="phone" /> Llamar
          </a>
          <a href={mapsUrl} target="_blank" rel="noreferrer" className="flex h-12 items-center justify-center gap-2 rounded-xl bg-white font-semibold ring-1 ring-slate-200 active:bg-slate-50">
            <Icon name="pin" /> Cómo llegar
          </a>
        </div>

        <Card className="mt-4 divide-y divide-slate-100">
          <InfoRow icon="phone" label="Teléfono">{client.phone}</InfoRow>
          {client.email && <InfoRow icon="mail" label="Correo">{client.email}</InfoRow>}
          <InfoRow icon="pin" label="Dirección">
            {client.address}
            <br />
            {client.postalCode} {client.city}
          </InfoRow>
          {client.notes && <InfoRow icon="file" label="Notas">{client.notes}</InfoRow>}
        </Card>

        <LinkButton to={`/reparaciones/nueva?cliente=${client.id}`} icon="plus" className="mt-4 w-full">
          Nueva reparación
        </LinkButton>

        <Section title={`Electrodomésticos (${own.length})`} action={<Link to={`/electrodomesticos/nuevo?cliente=${client.id}`} className="text-sm font-medium text-brand">Añadir</Link>}>
          {own.length ? (
            <List>
              {own.map((a) => (
                <ListRow key={a.id} to={`/electrodomesticos/${a.id}`} title={`${a.type} ${a.brand}`} detail={a.model} />
              ))}
            </List>
          ) : (
            <Card><EmptyState icon="appliance" title="Sin electrodomésticos" /></Card>
          )}
        </Section>

        <Section title={`Reparaciones (${history.length})`}>
          {history.length ? (
            <List>
              {history.map((r) => (
                <RepairRow key={r.id} repair={r} showClient={false} />
              ))}
            </List>
          ) : (
            <Card><EmptyState icon="wrench" title="Todavía no hay reparaciones" /></Card>
          )}
        </Section>

        <Section title={`Presupuestos (${clientQuotes.length})`} action={<Link to={`/presupuestos/nuevo?cliente=${client.id}`} className="text-sm font-medium text-brand">Crear</Link>}>
          {clientQuotes.length ? (
            <List>
              {clientQuotes.map((q) => (
                <QuoteRow key={q.id} quote={q} showClient={false} />
              ))}
            </List>
          ) : (
            <Card><EmptyState icon="file" title="Sin presupuestos" /></Card>
          )}
        </Section>
      </div>
    </>
  )
}
