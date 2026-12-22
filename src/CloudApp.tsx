import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { SupabaseDataProvider } from './data/SupabaseDataProvider'
import { FullScreenMessage } from './components/FullScreenMessage'
import { LoginPage } from './pages/LoginPage'
import { translateAuthError } from './lib/authErrors'
import { Button, Field, TextInput } from './components/ui'

/** Controla la sesión: sin sesión → acceso; con sesión → datos de su empresa. */
export function CloudApp({ db, children }: { db: SupabaseClient; children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [recovering, setRecovering] = useState(false)

  useEffect(() => {
    // Sin cobertura no se puede renovar la sesión caducada. Mientras siga guardada en
    // el móvil se deja trabajar con ella; el servidor la comprobará al volver la red.
    const orStored = (s: Session | null) => s ?? storedSession(db)
    const wait = setTimeout(() => setSession((cur) => (cur === undefined ? (storedSession(db) ?? undefined) : cur)), navigator.onLine ? 3000 : 0)
    db.auth.getSession().then(({ data }) => setSession((cur) => data.session ?? cur ?? orStored(null)))
    const { data } = db.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      setSession(event === 'SIGNED_OUT' ? null : orStored(s))
    })
    return () => {
      clearTimeout(wait)
      data.subscription.unsubscribe()
    }
  }, [db])

  if (session === undefined) return <FullScreenMessage loading title="Cargando…" />
  if (recovering && session) return <NewPassword db={db} onDone={() => setRecovering(false)} />
  if (!session) return <LoginPage db={db} />

  // key: al cambiar de usuario se recargan todos los datos desde cero
  return (
    <SupabaseDataProvider key={session.user.id} db={db} session={session}>
      {children}
    </SupabaseDataProvider>
  )
}

function storedSession(db: SupabaseClient): Session | null {
  try {
    const key = (db.auth as unknown as { storageKey: string }).storageKey
    const s = JSON.parse(localStorage.getItem(key) ?? 'null') as Session | null
    return s?.user?.id ? s : null
  } catch {
    return null
  }
}

function NewPassword({ db, onDone }: { db: SupabaseClient; onDone: () => void }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    const { error } = await db.auth.updateUser({ password })
    setBusy(false)
    if (error) setError(translateAuthError(error.message))
    else onDone()
  }

  return (
    <div className="flex min-h-dvh flex-col justify-center px-5">
      <form onSubmit={submit} className="mx-auto w-full max-w-sm space-y-3">
        <h1 className="text-2xl font-bold">Nueva contraseña</h1>
        <Field label="Contraseña" hint="mínimo 8 caracteres">
          <TextInput type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        <Button type="submit" disabled={busy} className="h-14 w-full text-lg">
          Guardar contraseña
        </Button>
      </form>
    </div>
  )
}
