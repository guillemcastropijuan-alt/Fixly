import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useData } from '../data/api'
import { emptyAppliance } from '../lib/defaults'
import { ApplianceForm } from '../components/ApplianceForm'
import { Button, Card, EmptyState, PageHeader } from '../components/ui'

export function NewAppliancePage() {
  const { clients, addAppliance } = useData()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const owner = clients.find((c) => c.id === params.get('cliente'))
  const [value, setValue] = useState(emptyAppliance)
  const [saving, setSaving] = useState(false)
  const valid = value.type.trim() && value.brand.trim()

  if (!owner) {
    return (
      <>
        <PageHeader title="Nuevo electrodoméstico" back />
        <EmptyState icon="users" title="Elige antes un cliente" text="Los equipos se añaden desde la ficha del cliente." />
      </>
    )
  }

  return (
    <>
      <PageHeader title="Nuevo electrodoméstico" subtitle={owner.name} back />
      <form
        className="px-4 md:px-0"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!valid || saving) return
          setSaving(true)
          try {
            const a = await addAppliance({ ...value, clientId: owner.id })
            navigate(`/electrodomesticos/${a.id}`, { replace: true })
          } catch {
            setSaving(false)
          }
        }}
      >
        <Card className="p-4">
          <ApplianceForm value={value} onChange={setValue} />
        </Card>
        <Button type="submit" disabled={!valid || saving} icon="check" className="mt-4 h-14 w-full text-lg">
          Guardar electrodoméstico
        </Button>
      </form>
    </>
  )
}
