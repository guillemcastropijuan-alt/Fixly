import { useState, type FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Button, Field, TextInput } from '../components/ui'
import { enterExample } from '../lib/example'
import { translateAuthError } from '../lib/authErrors'

type Mode = 'entrar' | 'registro' | 'recuperar'


export function LoginPage({ db }: { db: SupabaseClient }) {
  const [mode, setMode] = useState<Mode>(() => (new URLSearchParams(location.search).has('registro') ? 'registro' : 'entrar'))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setInfo('')
    const redirectTo = window.location.origin
    try {
      if (mode === 'entrar') {
        const { error } = await db.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw error
      } else if (mode === 'registro') {
        const { data, error } = await db.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: redirectTo } })
        if (error) throw error
        if (!data.session) setInfo(`Te hemos enviado un correo a ${email.trim()}. Ábrelo y pulsa el enlace para activar la cuenta.`)
      } else {
        const { error } = await db.auth.resetPasswordForEmail(email.trim(), { redirectTo })
        if (error) throw error
        setInfo('Si hay una cuenta con ese correo, te llegará un enlace para poner una contraseña nueva.')
      }
    } catch (err) {
      setError(translateAuthError(err instanceof Error ? err.message : String(err)))
    } finally {
      setBusy(false)
    }
  }

  const titles: Record<Mode, string> = { entrar: 'Entrar', registro: 'Crear cuenta', recuperar: 'Recuperar contraseña' }

  return (
    <div className="flex min-h-dvh flex-col justify-center px-5 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <img src="/icons/icon.svg" alt="" className="mb-3 size-16 rounded-2xl shadow-sm" />
          <h1 className="text-2xl font-bold tracking-tight">Bolty</h1>
          <p className="text-slate-500">Tus reparaciones, en el bolsillo</p>
        </div>

        {mode !== 'recuperar' && (
          <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-200/70 p-1">
            {(['entrar', 'registro'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m)
                  setError('')
                  setInfo('')
                }}
                className={`h-10 rounded-lg text-sm font-semibold ${mode === m ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
              >
                {titles[m]}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={submit} className="space-y-3">
          {mode === 'recuperar' && <h2 className="text-lg font-semibold">{titles.recuperar}</h2>}
          <Field label="Correo electrónico">
            <TextInput type="email" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          {mode !== 'recuperar' && (
            <Field label="Contraseña" hint={mode === 'registro' ? 'mínimo 8 caracteres' : undefined}>
              <TextInput
                type="password"
                autoComplete={mode === 'registro' ? 'new-password' : 'current-password'}
                required
                minLength={mode === 'registro' ? 8 : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
          )}

          {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          {info && <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{info}</p>}

          <Button type="submit" disabled={busy} className="mt-2 h-14 w-full text-lg">
            {busy ? 'Un momento…' : mode === 'entrar' ? 'Entrar' : mode === 'registro' ? 'Crear cuenta' : 'Enviar enlace'}
          </Button>
        </form>

        <div className="mt-4 text-center">
          {mode === 'entrar' && (
            <button type="button" onClick={() => setMode('recuperar')} className="h-10 text-sm font-medium text-brand">
              ¿Has olvidado la contraseña?
            </button>
          )}
          {mode === 'recuperar' && (
            <button type="button" onClick={() => setMode('entrar')} className="h-10 text-sm font-medium text-brand">
              Volver a entrar
            </button>
          )}
        </div>

        {mode !== 'recuperar' && (
          <div className="mt-4 border-t border-slate-200 pt-5 text-center">
            <Button type="button" variant="secondary" className="h-12 w-full" onClick={enterExample}>
              Probar con datos de ejemplo
            </Button>
            <p className="mt-2 text-xs text-slate-500">Sin cuenta. Toca lo que quieras: nada es real.</p>
          </div>
        )}
      </div>
    </div>
  )
}
