import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useData } from '../data/store'
import { emptyClient } from '../lib/defaults'
import { ClientForm } from '../components/ClientForm'
import { Button, Card, PageHeader } from '../components/ui'

export function NewClientPage() {
  const { addClient } = useData()
  const navigate = useNavigate()
  const [value, setValue] = useState(emptyClient)
  const valid = value.name.trim() && value.phone.trim()

  return (
    <>
      <PageHeader title="Nuevo cliente" back />
      <form
        className="px-4 md:px-0"
        onSubmit={(e) => {
          e.preventDefault()
          if (!valid) return
          const c = addClient(value)
          navigate(`/clientes/${c.id}`, { replace: true })
        }}
      >
        <Card className="p-4">
          <ClientForm value={value} onChange={setValue} />
        </Card>
        <Button type="submit" disabled={!valid} icon="check" className="mt-4 h-14 w-full text-lg">
          Guardar cliente
        </Button>
      </form>
    </>
  )
}
