import { NO_REFERENCE } from './format'
import type { Appliance, Repair } from '../types'

/** Número para wa.me. Los españoles de 9 cifras llevan el 34 delante. */
export function whatsappNumber(phone: string) {
  const intl = /^\s*(\+|00)/.test(phone)
  const d = phone.replace(/\D/g, '').replace(/^00/, '')
  if (!intl && /^[6789]\d{8}$/.test(d)) return `34${d}`
  return d.length >= 10 ? d : ''
}

export const whatsappUrl = (phone: string, text: string) => `https://wa.me/${whatsappNumber(phone)}?text=${encodeURIComponent(text)}`

/** Mensajes listos. El técnico los revisa y los envía él desde WhatsApp. */
export function repairMessages(clientName: string, company: string, a: Appliance | undefined, r: Repair): { label: string; text: string }[] {
  const first = clientName.trim().split(/\s+/)[0]
  const hi = `Hola, ${first}. Soy de ${company}.`
  const item = a ? `${a.type.toLowerCase()} ${a.brand}`.trim() : 'electrodoméstico'
  const visit = r.visitAt ? new Date(r.visitAt) : null
  const day = visit?.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })
  const time = visit?.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
  return [
    ...(visit && visit > new Date() ? [{ label: 'Confirmar la visita', text: `${hi} Le confirmo la visita del ${day} a las ${time} por la reparación de su ${item}. Si no le va bien, dígamelo y buscamos otra hora.` }] : []),
    { label: 'Voy de camino', text: `${hi} Voy de camino a su domicilio por la reparación de su ${item}.` },
    { label: 'Esperando la pieza', text: `${hi} Estamos esperando la pieza para la reparación de su ${item}. Le aviso en cuanto llegue.` },
    { label: 'Reparación terminada', text: `${hi} La reparación de su ${item}${r.reference === NO_REFERENCE ? '' : ` (${r.reference})`} ya está terminada. ¿Cuándo le va bien que se lo entreguemos?` },
    { label: 'Mensaje en blanco', text: `${hi} ` },
  ]
}
