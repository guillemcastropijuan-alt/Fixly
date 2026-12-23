import { useState } from 'react'
import type { CompanySettings } from '../types'
import { useData } from '../data/api'
import { mockCompany } from '../data/mock'
import { BrandSettings } from '../components/BrandSettings'
import { NumberInput } from '../components/NumberInput'
import { Icon } from '../components/Icon'
import { Button, Card, Field, List, ListRow, PageHeader, Section, TextInput } from '../components/ui'

export function SettingsPage() {
  const { mode, company, updateCompany, resetDemo, userEmail, signOut } = useData()
  const [draft, setDraft] = useState(company)
  const set = (k: keyof CompanySettings) => (e: { target: { value: string } }) =>
    setDraft((d) => ({ ...d, [k]: e.target.value }))

  const save = () => {
    const patch: Partial<CompanySettings> = {}
    // El logo y el color se guardan aparte (BrandSettings)
    const fields = (Object.keys(draft) as (keyof CompanySettings)[]).filter((k) => k !== 'logo' && k !== 'brandColor')
    for (const k of fields) if (draft[k] !== company[k]) Object.assign(patch, { [k]: draft[k] })
    if (!Object.keys(patch).length) return
    if (patch.name !== undefined && !patch.name.trim()) {
      setDraft((d) => ({ ...d, name: company.name }))
      return
    }
    updateCompany(patch).catch(() => setDraft(company))
  }

  return (
    <>
      <PageHeader title="Ajustes" />
      <div className="px-4 md:px-0">
        {mode === 'cloud' ? (
          <Card className="flex items-center gap-3 p-4">
            <div className="min-w-0 flex-1">
              <div className="text-xs font-medium text-slate-500">Sesión iniciada</div>
              <div className="truncate font-medium">{userEmail}</div>
            </div>
            <Button variant="secondary" className="h-11 shrink-0 px-4 text-sm" onClick={() => signOut?.()}>
              Cerrar sesión
            </Button>
          </Card>
        ) : (
          <Card className="bg-amber-50 p-4 ring-amber-200">
            <div className="font-semibold">Modo demo</div>
            <p className="mt-1 text-sm text-slate-600">Estás usando datos de prueba guardados solo en este navegador.</p>
          </Card>
        )}

        <Section title="Importar y exportar">
          <List>
            <ListRow to="/ajustes/importar" leading={<Icon name="upload" className="size-5 shrink-0 text-brand" />} title="Importar datos" detail="Trae tus clientes de otra app o de un Excel" />
            <ListRow to="/ajustes/exportar" leading={<Icon name="download" className="size-5 shrink-0 text-brand" />} title="Exportar datos" detail="Llévate todo en Excel o CSV" />
          </List>
        </Section>

        <Section title="Datos de la empresa">
          <Card className="space-y-3 p-4">
            <p className="text-sm text-slate-500">Saldrán en los presupuestos y partes de trabajo. Se guardan solos.</p>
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
                <NumberInput max={100} value={draft.defaultVat} onChange={(n) => setDraft((d) => ({ ...d, defaultVat: n }))} onBlur={save} />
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

        <BrandSettings />

        <Section title="Ayuda">
          <List>
            <a href={`mailto:nouapps.studio@gmail.com?subject=${encodeURIComponent('Bolty: ayuda o sugerencia')}`} className="flex min-h-16 items-center gap-3 px-4 py-3 active:bg-slate-50">
              <Icon name="mail" className="size-5 shrink-0 text-brand" />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">Escríbenos</span>
                <span className="block text-sm text-slate-500">Dudas, fallos o ideas para mejorar</span>
              </span>
            </a>
          </List>
        </Section>

        {mode === 'demo' && resetDemo && (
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

        <p className="mt-8 text-center text-xs text-slate-500">Bolty · versión 1.0</p>
      </div>
    </>
  )
}
