import { COMMON_TYPES, type ApplianceDraft } from '../lib/defaults'
import { Field, TextArea, TextInput } from './ui'

/** Formulario de electrodoméstico con tipos frecuentes a un toque. */
export function ApplianceForm({ value, onChange, compact }: { value: ApplianceDraft; onChange: (v: ApplianceDraft) => void; compact?: boolean }) {
  const set = (k: keyof ApplianceDraft) => (e: { target: { value: string } }) => onChange({ ...value, [k]: e.target.value })
  return (
    <div className="space-y-3">
      <Field label="Tipo">
        <div className="mb-2 flex flex-wrap gap-1.5">
          {COMMON_TYPES.map((t) => (
            <button
              type="button"
              key={t}
              onClick={() => onChange({ ...value, type: t })}
              className={`h-9 rounded-full px-3 text-sm font-medium ${value.type === t ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 active:bg-slate-200'}`}
            >
              {t}
            </button>
          ))}
        </div>
        <TextInput value={value.type} onChange={set('type')} placeholder="U otro tipo…" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Marca">
          <TextInput value={value.brand} onChange={set('brand')} placeholder="Bosch" />
        </Field>
        <Field label="Modelo">
          <TextInput value={value.model} onChange={set('model')} placeholder="WAU28T64ES" />
        </Field>
      </div>
      {!compact && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nº de serie" hint="opcional">
              <TextInput value={value.serialNumber ?? ''} onChange={set('serialNumber')} />
            </Field>
            <Field label="Fecha de compra" hint="opcional">
              <TextInput type="date" value={value.purchaseDate ?? ''} onChange={set('purchaseDate')} />
            </Field>
          </div>
          <Field label="Información adicional" hint="opcional">
            <TextArea rows={2} value={value.notes ?? ''} onChange={set('notes')} />
          </Field>
        </>
      )}
    </div>
  )
}
