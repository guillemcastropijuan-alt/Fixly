import { useState } from 'react'
import type { Appliance, Client, Repair } from '../types'
import { useData } from '../data/api'
import { stopIfExample } from '../data/mock'
import { repairMessages, whatsappNumber, whatsappUrl } from '../lib/whatsapp'
import { Icon } from './Icon'
import { Sheet } from './ui'

/** Abre WhatsApp con un mensaje ya escrito. Bolty no envía nada por su cuenta. */
export function WhatsAppButton({ client, appliance, repair }: { client: Client; appliance?: Appliance; repair: Repair }) {
  const { company } = useData()
  const [open, setOpen] = useState(false)
  if (!whatsappNumber(client.phone)) return null
  return (
    <>
      <button onClick={() => setOpen(true)} className="grid size-12 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-700 active:bg-emerald-100" aria-label={`Escribir a ${client.name} por WhatsApp`}>
        <Icon name="message" />
      </button>
      <Sheet open={open} title="Escribir por WhatsApp" onClose={() => setOpen(false)}>
        <div className="max-h-[65dvh] space-y-2 overflow-y-auto px-5 pb-2">
          <p className="text-sm text-slate-500">Elige un mensaje. Podrás cambiarlo antes de enviarlo.</p>
          {repairMessages(client.name, company.name, appliance, repair).map((m) => (
            <a key={m.label} href={whatsappUrl(client.phone, m.text)} target="_blank" rel="noreferrer" onClick={(e) => { stopIfExample(client.id, e); setOpen(false) }} className="block rounded-xl bg-slate-100 px-4 py-3 active:bg-slate-200">
              <span className="block font-semibold">{m.label}</span>
              <span className="line-clamp-2 text-sm text-slate-600">{m.text}</span>
            </a>
          ))}
        </div>
      </Sheet>
    </>
  )
}
