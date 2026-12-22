import { useRef, useState } from 'react'
import { useData } from '../data/api'
import { DEFAULT_BRAND } from '../lib/color'
import { blobToDataUrl } from '../lib/image'
import { Icon } from './Icon'
import { Card, Section } from './ui'

const COLORS = [
  [DEFAULT_BRAND, 'Azul'], ['#0f766e', 'Turquesa'], ['#15803d', 'Verde'], ['#b45309', 'Ocre'],
  ['#c2410c', 'Naranja'], ['#b91c1c', 'Rojo'], ['#7e22ce', 'Morado'], ['#334155', 'Gris'],
] as const

/** Reduce el logo a PNG (máx. 480 px de lado) conservando la transparencia. */
async function shrinkLogo(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  for (const side of [480, 320, 200]) {
    const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'))
    const url = blob ? await blobToDataUrl(blob) : ''
    if (url && url.length <= 390000) return url
  }
  throw new Error('demasiado grande')
}

export function BrandSettings() {
  const { company, updateCompany, hasBranding } = useData()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!hasBranding) return null

  async function save(patch: { logo?: string; brandColor?: string }) {
    setBusy(true)
    setError('')
    try {
      await updateCompany(patch)
    } catch {
      /* el aviso ya se muestra */
    } finally {
      setBusy(false)
    }
  }

  async function pick(file: File | undefined) {
    if (!file) return
    setError('')
    let logo: string
    try {
      logo = await shrinkLogo(file)
    } catch {
      setError('No se ha podido leer la imagen. Prueba con un PNG o un JPG.')
      return
    }
    await save({ logo })
  }

  const color = company.brandColor ?? DEFAULT_BRAND
  return (
    <Section title="Aspecto de tus documentos">
      <Card className="space-y-4 p-4">
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
        <div className="flex items-center gap-3">
          <div className="grid h-20 w-28 shrink-0 place-items-center overflow-hidden rounded-xl bg-white p-2 ring-1 ring-slate-200">
            {company.logo ? <img src={company.logo} alt="Tu logo" className="max-h-full max-w-full object-contain" /> : <Icon name="image" className="size-7 text-slate-300" />}
          </div>
          <div className="min-w-0 flex-1">
            <button disabled={busy} onClick={() => input.current?.click()} className="h-11 w-full rounded-xl bg-slate-100 px-3 font-semibold active:bg-slate-200 disabled:opacity-50">
              {company.logo ? 'Cambiar logo' : 'Poner logo'}
            </button>
            {company.logo && (
              <button disabled={busy} onClick={() => save({ logo: '' })} className="mt-1 h-10 w-full text-sm font-semibold text-red-600">
                Quitar logo
              </button>
            )}
          </div>
        </div>
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        <div>
          <p className="mb-2 text-sm font-medium text-slate-700">Color</p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Color de los documentos">
            {COLORS.map(([hex, name]) => (
              <button
                key={hex}
                role="radio"
                aria-checked={color === hex}
                aria-label={name}
                disabled={busy}
                onClick={() => save({ brandColor: hex })}
                style={{ backgroundColor: hex }}
                className={`grid size-11 place-items-center rounded-full text-white ${color === hex ? 'ring-2 ring-slate-900 ring-offset-2' : ''}`}
              >
                {color === hex && <Icon name="check" className="size-5" />}
              </button>
            ))}
          </div>
        </div>
        <p className="text-xs text-slate-500">Se usan en el parte de trabajo, el presupuesto y el resguardo.</p>
      </Card>
    </Section>
  )
}
