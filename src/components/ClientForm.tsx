import type { NewClient } from '../data/store'
import { Field, TextArea, TextInput } from './ui'

/** Formulario de cliente. `compact` oculta los campos opcionales. */
export function ClientForm({ value, onChange, compact }: { value: NewClient; onChange: (v: NewClient) => void; compact?: boolean }) {
  const set = (k: keyof NewClient) => (e: { target: { value: string } }) => onChange({ ...value, [k]: e.target.value })
  return (
    <div className="space-y-3">
      <Field label="Nombre y apellidos">
        <TextInput autoFocus autoComplete="off" value={value.name} onChange={set('name')} placeholder="Marta Puig" />
      </Field>
      <Field label="Teléfono">
        <TextInput type="tel" inputMode="tel" value={value.phone} onChange={set('phone')} placeholder="600 000 000" />
      </Field>
      <Field label="Dirección">
        <TextInput value={value.address} onChange={set('address')} placeholder="Calle, número, piso" />
      </Field>
      <div className="grid grid-cols-[7rem_1fr] gap-3">
        <Field label="C. P.">
          <TextInput inputMode="numeric" maxLength={5} value={value.postalCode} onChange={set('postalCode')} placeholder="08001" />
        </Field>
        <Field label="Localidad">
          <TextInput value={value.city} onChange={set('city')} placeholder="Barcelona" />
        </Field>
      </div>
      {!compact && (
        <>
          <Field label="Correo" hint="opcional">
            <TextInput type="email" inputMode="email" value={value.email ?? ''} onChange={set('email')} />
          </Field>
          <Field label="Notas" hint="opcional">
            <TextArea rows={2} value={value.notes ?? ''} onChange={set('notes')} placeholder="Horario, portero, cómo llegar…" />
          </Field>
        </>
      )}
    </div>
  )
}
