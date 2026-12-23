import { useState } from 'react'
import { Icon } from './Icon'
import { Sheet } from './ui'

/** Botón que genera un PDF y deja compartirlo, verlo o descargarlo. */
export function PdfButton({ label, title, fileName, build, beforeGenerate, photos = 0 }: {
  label: string
  title: string
  fileName: string
  build: (withPhotos: boolean) => Promise<Blob>
  beforeGenerate?: () => void
  /** Cuántas fotos se pueden añadir. */
  photos?: number
}) {
  const [open, setOpen] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const [withPhotos, setWithPhotos] = useState(false)

  async function generate(include = false) {
    setWithPhotos(include)
    beforeGenerate?.()
    setOpen(true)
    setBusy(true)
    setError('')
    setFile(null)
    try {
      const blob = await build(include)
      setFile(new File([blob], fileName, { type: 'application/pdf' }))
    } catch {
      setError(include ? 'No se han podido añadir las fotos. Revisa la conexión o crea el PDF sin ellas.' : 'No se ha podido crear el PDF. Inténtalo de nuevo.')
    } finally {
      setBusy(false)
    }
  }

  const canShare = file && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })

  async function share() {
    if (!file) return
    try {
      await navigator.share({ files: [file], title })
      setOpen(false)
    } catch (e) {
      // Si la persona cierra el menú de compartir no es un error
      if ((e as Error)?.name !== 'AbortError') setError('No se ha podido compartir. Prueba a descargarlo.')
    }
  }

  function download() {
    if (!file) return
    const url = URL.createObjectURL(file)
    const a = document.createElement('a')
    a.href = url
    a.download = file.name
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 30_000)
  }

  function view() {
    if (!file) return
    const url = URL.createObjectURL(file)
    window.open(url, '_blank')
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  return (
    <>
      <button
        onClick={() => generate()}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-white font-semibold text-slate-900 ring-1 ring-slate-200 active:bg-slate-50"
      >
        <Icon name="file" className="size-5 text-brand" />
        {label}
      </button>

      <Sheet open={open} title={title} onClose={() => setOpen(false)}>
        <div className="space-y-2 px-5 pb-2">
          {photos > 0 && (
            <label className="flex h-12 items-center gap-3 rounded-xl bg-slate-50 px-4 font-medium">
              <input type="checkbox" className="size-5 accent-brand" checked={withPhotos} disabled={busy} onChange={(e) => generate(e.target.checked)} />
              Incluir las fotos ({photos})
            </label>
          )}
          {busy && <p className="py-6 text-center text-slate-500">Preparando el PDF…</p>}
          {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          {file && (
            <>
              <p className="pb-2 text-sm text-slate-500">{file.name}</p>
              {canShare && (
                <SheetButton primary icon="share" onClick={share}>
                  Compartir (WhatsApp, correo…)
                </SheetButton>
              )}
              <SheetButton icon="file" onClick={view}>Ver</SheetButton>
              <SheetButton icon="download" onClick={download}>Descargar</SheetButton>
            </>
          )}
        </div>
      </Sheet>
    </>
  )
}

function SheetButton({ primary, icon, onClick, children }: { primary?: boolean; icon: 'share' | 'file' | 'download'; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`flex h-14 w-full items-center justify-center gap-2 rounded-xl text-base font-semibold ${
        primary ? 'bg-brand text-white active:bg-brand-dark' : 'bg-slate-100 text-slate-900 active:bg-slate-200'
      }`}
    >
      <Icon name={icon} className="size-5" />
      {children}
    </button>
  )
}
