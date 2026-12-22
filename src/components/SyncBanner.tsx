import { useState } from 'react'
import { useData } from '../data/api'
import { useOnline } from '../hooks/useOnline'

/** Franja superior: sin conexión, cambios por subir o cambios rechazados. */
export function SyncBanner() {
  const { pending, failed, retryFailed, discardFailed, mode } = useData()
  const online = useOnline()
  const [busy, setBusy] = useState(false)
  const run = async (fn?: () => Promise<void>) => {
    setBusy(true)
    await fn?.().catch(() => {})
    setBusy(false)
  }
  const n = `${pending} ${pending === 1 ? 'cambio' : 'cambios'}`
  if (failed)
    return (
      <div role="alert" className="bg-red-50 px-4 py-2 pt-[calc(0.5rem+env(safe-area-inset-top))] text-center text-sm text-red-800">
        <b>{failed} {failed === 1 ? 'cambio no se ha podido subir' : 'cambios no se han podido subir'}.</b> {failed === 1 ? 'Sigue guardado' : 'Siguen guardados'} en este móvil.
        <div className="flex justify-center gap-2">
          <button disabled={busy} onClick={() => run(retryFailed)} className="h-10 px-3 font-semibold">Reintentar</button>
          <button disabled={busy} onClick={() => confirm('¿Descartar esos cambios? No se podrán recuperar.') && run(discardFailed)} className="h-10 px-3 font-semibold">Descartar</button>
        </div>
      </div>
    )
  if (online && !pending) return null
  return (
    <p role="status" className="bg-amber-100 px-4 py-2 pt-[calc(0.5rem+env(safe-area-inset-top))] text-center text-sm font-medium text-amber-900">
      {!online && mode === 'demo' && 'Sin conexión.'}
      {!online && mode === 'cloud' && (pending ? `Sin conexión. ${n} en este móvil: se subirán solos.` : 'Sin conexión. Puedes seguir trabajando.')}
      {online && `Subiendo ${n}…`}
    </p>
  )
}
