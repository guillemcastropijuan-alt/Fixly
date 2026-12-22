import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useData, useLookup } from '../data/api'
import type { ApplianceDraft } from '../lib/defaults'
import { ApplianceForm } from '../components/ApplianceForm'
import { Button, Card, EmptyState, PageHeader } from '../components/ui'

export function EditAppliancePage() {
  const { id } = useParams()
  const { appliances, repairs, updateAppliance, deleteAppliance } = useData()
  const { client } = useLookup()
  const navigate = useNavigate()
  const appliance = appliances.find((a) => a.id === id)
  const [value, setValue] = useState<ApplianceDraft | null>(() =>
    appliance
      ? { type: appliance.type, brand: appliance.brand, model: appliance.model, serialNumber: appliance.serialNumber ?? '', purchaseDate: appliance.purchaseDate ?? '', notes: appliance.notes ?? '' }
      : null,
  )
  const [saving, setSaving] = useState(false)

  if (!appliance || !value) {
    return (
      <>
        <PageHeader title="Editar electrodoméstico" back />
        <EmptyState icon="appliance" title="No se ha encontrado el equipo" />
      </>
    )
  }

  const valid = value.type.trim() && value.brand.trim()
  const repairCount = repairs.filter((r) => r.applianceId === appliance.id).length

  async function remove() {
    const msg = `¿Borrar ${appliance!.type} ${appliance!.brand}?${
      repairCount ? `\n\nTambién se borrarán sus ${repairCount} reparaci${repairCount > 1 ? 'ones' : 'ón'}.` : ''
    }\n\nNo se puede deshacer.`
    if (!confirm(msg)) return
    setSaving(true)
    try {
      await deleteAppliance(appliance!.id)
      navigate(`/clientes/${appliance!.clientId}`, { replace: true })
    } catch {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader title="Editar electrodoméstico" subtitle={client(appliance.clientId)?.name} back />
      <form
        className="px-4 pb-6 md:px-0"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!valid || saving) return
          setSaving(true)
          try {
            await updateAppliance(appliance.id, value)
            navigate(-1)
          } catch {
            setSaving(false)
          }
        }}
      >
        <Card className="p-4">
          <ApplianceForm value={value} onChange={setValue} />
        </Card>
        <Button type="submit" disabled={!valid || saving} icon="check" className="mt-4 h-14 w-full text-lg">
          Guardar cambios
        </Button>
        <button type="button" onClick={remove} disabled={saving} className="mt-8 h-11 w-full rounded-xl text-sm font-semibold text-red-600 active:bg-red-50">
          Borrar electrodoméstico
        </button>
      </form>
    </>
  )
}
