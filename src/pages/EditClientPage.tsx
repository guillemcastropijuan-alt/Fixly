import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useData, type NewClient } from '../data/api'
import { ClientForm } from '../components/ClientForm'
import { Button, Card, EmptyState, PageHeader } from '../components/ui'

export function EditClientPage() {
  const { id } = useParams()
  const { clients, appliances, repairs, quotes, updateClient, deleteClient } = useData()
  const navigate = useNavigate()
  const client = clients.find((c) => c.id === id)
  const [value, setValue] = useState<NewClient | null>(() =>
    client
      ? { name: client.name, phone: client.phone, email: client.email ?? '', address: client.address, postalCode: client.postalCode, city: client.city, notes: client.notes ?? '' }
      : null,
  )
  const [saving, setSaving] = useState(false)

  if (!client || !value) {
    return (
      <>
        <PageHeader title="Editar cliente" back />
        <EmptyState icon="users" title="No se ha encontrado el cliente" />
      </>
    )
  }

  const valid = value.name.trim() && value.phone.trim()
  const counts = {
    appliances: appliances.filter((a) => a.clientId === client.id).length,
    repairs: repairs.filter((r) => r.clientId === client.id).length,
    quotes: quotes.filter((q) => q.clientId === client.id).length,
  }

  async function remove() {
    const extra = [
      counts.appliances && `${counts.appliances} electrodoméstico${counts.appliances > 1 ? 's' : ''}`,
      counts.repairs && `${counts.repairs} reparaci${counts.repairs > 1 ? 'ones' : 'ón'}`,
      counts.quotes && `${counts.quotes} presupuesto${counts.quotes > 1 ? 's' : ''}`,
    ].filter(Boolean)
    const msg = `¿Borrar a ${client!.name}?${extra.length ? `\n\nTambién se borrarán ${extra.join(', ')}.` : ''}\n\nNo se puede deshacer.`
    if (!confirm(msg)) return
    setSaving(true)
    try {
      await deleteClient(client!.id)
      navigate('/clientes', { replace: true })
    } catch {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader title="Editar cliente" subtitle={client.name} back />
      <form
        className="px-4 pb-6 md:px-0"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!valid || saving) return
          setSaving(true)
          try {
            await updateClient(client.id, value)
            navigate(-1)
          } catch {
            setSaving(false)
          }
        }}
      >
        <Card className="p-4">
          <ClientForm value={value} onChange={setValue} />
        </Card>
        <Button type="submit" disabled={!valid || saving} icon="check" className="mt-4 h-14 w-full text-lg">
          Guardar cambios
        </Button>
        <button type="button" onClick={remove} disabled={saving} className="mt-8 h-11 w-full rounded-xl text-sm font-semibold text-red-600 active:bg-red-50">
          Borrar cliente
        </button>
      </form>
    </>
  )
}
