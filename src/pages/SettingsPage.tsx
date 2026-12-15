import { useState } from 'react'
import type { CompanySettings } from '../types'
import { useData } from '../data/store'
import { isSupabaseConfigured } from '../lib/supabase'
import { mockCompany } from '../data/mock'
import { Button, Card, Field, PageHeader, Section, TextInput } from '../components/ui'

export function SettingsPage() {
  const { company, updateCompany, resetDemo } = useData()
  const [draft, setDraft] = useState(company)
  const set = (k: keyof CompanySettings) => (e: { target: { value: string } }) =>
    setDraft((d) => ({ ...d, [k]: k === 'defaultVat' ? Number(e.target.value) : e.target.value }))
  const save = () => updateCompany(draft)

  return (
    <>
      <PageHeader title="Ajustes" />
      <div className="px-4 md:px-0">
        <Card className={`p-4 ${isSupabaseConfigured ? '' : 'bg-amber-50 ring-amber-200'}`}>
          <div className="font-semibold">{isSupabaseConfigured ? 'Conectado a Supabase' : 'Modo demo'}</div>
          <p className="mt-1 text-sm text-slate-600">
            {isSupabaseConfigured
              ? 'Los datos se guardarán en tu base de datos.'
              : 'Estás usando datos de prueba guardados solo en este navegador. Cuando configuremos Supabase se guardarán en la nube.'}
          </p>
        </Card>

        <Section title="Datos de la empresa">
          <Card className="space-y-3 p-4">
            <p className="text-sm text-slate-500">Saldrán en los presupuestos y partes de trabajo.</p>
            <Field label="Nombre comercial">
              <TextInput value={draft.name} onChange={set('name')} onBlur={save} />
            </Field>
            <Field label="NIF / CIF">
              <TextInput value={draft.taxId} onChange={set('taxId')} onBlur={save} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Teléfono">
                <TextInput type="tel" value={draft.phone} onChange={set('phone')} onBlur={save} />
              </Field>
              <Field label="IVA por defecto (%)">
                <TextInput type="number" inputMode="decimal" value={draft.defaultVat} onChange={set('defaultVat')} onBlur={save} />
              </Field>
            </div>
            <Field label="Correo">
              <TextInput type="email" value={draft.email} onChange={set('email')} onBlur={save} />
            </Field>
            <Field label="Dirección">
              <TextInput value={draft.address} onChange={set('address')} onBlur={save} />
            </Field>
          </Card>
        </Section>

        {!isSupabaseConfigured && (
          <Section title="Datos de prueba">
            <Button
              variant="secondary"
              className="w-full text-red-600"
              onClick={() => {
                if (confirm('¿Restablecer los datos de prueba? Se perderán los cambios hechos en el modo demo.')) {
                  resetDemo()
                  setDraft(mockCompany)
                }
              }}
            >
              Restablecer datos de prueba
            </Button>
          </Section>
        )}

        <p className="mt-8 text-center text-xs text-slate-400">Repara · versión 0.1</p>
      </div>
    </>
  )
}
