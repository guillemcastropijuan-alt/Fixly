import { useState, type FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Button, Field, TextInput } from '../components/ui'

/** Primer acceso: crear la empresa (o el negocio del autónomo). */
export function OnboardingPage({ db, email, onCreated, onSignOut }: { db: SupabaseClient; email?: string; onCreated: () => void; onSignOut: () => void }) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setBusy(true)
    setError('')
    const { error } = await db.rpc('create_company', { company_name: name.trim() })
    setBusy(false)
    if (error) setError(`No se ha podido crear: ${error.message}`)
    else onCreated()
  }

  return (
    <div className="flex min-h-dvh flex-col justify-center px-5 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <form onSubmit={submit} className="mx-auto w-full max-w-sm">
        <img src="/icons/icon.svg" alt="" className="mb-4 size-14 rounded-2xl" />
        <h1 className="text-2xl font-bold tracking-tight">¡Bienvenido a Fixly!</h1>
        <p className="mt-1 text-slate-600">¿Cómo se llama tu negocio? Saldrá en los presupuestos y partes de trabajo. Lo puedes cambiar luego en Ajustes.</p>

        <div className="mt-6">
          <Field label="Nombre del negocio">
            <TextInput autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej.: Reparaciones Martínez" />
          </Field>
        </div>
        {error && <p className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

        <Button type="submit" disabled={busy || !name.trim()} className="mt-5 h-14 w-full text-lg">
          {busy ? 'Creando…' : 'Empezar'}
        </Button>
        <p className="mt-6 text-center text-sm text-slate-500">
          {email} ·{' '}
          <button type="button" onClick={onSignOut} className="font-medium text-brand">
            Cerrar sesión
          </button>
        </p>
      </form>
    </div>
  )
}
