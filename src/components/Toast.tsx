import { useEffect } from 'react'
import { Icon } from './Icon'

/** Aviso flotante (errores al guardar). Se cierra solo a los 6 s. */
export function Toast({ message, onClose }: { message: string | null; onClose: () => void }) {
  useEffect(() => {
    if (!message) return
    const t = setTimeout(onClose, 6000)
    return () => clearTimeout(t)
  }, [message, onClose])

  if (!message) return null
  return (
    <div role="alert" className="fixed inset-x-4 top-[calc(0.75rem+env(safe-area-inset-top))] z-[60] mx-auto flex max-w-md items-start gap-3 rounded-2xl bg-slate-900 px-4 py-3 text-white shadow-xl">
      <p className="flex-1 text-sm">{message}</p>
      <button onClick={onClose} className="-m-1 grid size-8 shrink-0 place-items-center rounded-full active:bg-white/10" aria-label="Cerrar aviso">
        <Icon name="x" className="size-4" />
      </button>
    </div>
  )
}
