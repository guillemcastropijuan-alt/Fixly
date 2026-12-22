import { useEffect, useRef, useState } from 'react'
import { Button } from './ui'

/** Lienzo para firmar con el dedo o el ratón. Devuelve un PNG con fondo transparente. */
export function SignaturePad({ onSave, onCancel, saving }: { onSave: (png: Blob) => void; onCancel: () => void; saving?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const last = useRef<{ x: number; y: number } | null>(null)
  const [empty, setEmpty] = useState(true)

  useEffect(() => {
    const canvas = canvasRef.current!
    const ratio = Math.max(1, window.devicePixelRatio || 1)
    const rect = canvas.getBoundingClientRect()
    canvas.width = rect.width * ratio
    canvas.height = rect.height * ratio
    const ctx = canvas.getContext('2d')!
    ctx.scale(ratio, ratio)
    ctx.lineWidth = 2.4
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#0f172a'
  }, [])

  const point = (e: React.PointerEvent) => {
    const r = canvasRef.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  function down(e: React.PointerEvent) {
    e.preventDefault()
    canvasRef.current!.setPointerCapture(e.pointerId)
    drawing.current = true
    last.current = point(e)
    const ctx = canvasRef.current!.getContext('2d')!
    ctx.beginPath()
    ctx.arc(last.current.x, last.current.y, 1.2, 0, Math.PI * 2)
    ctx.fillStyle = '#0f172a'
    ctx.fill()
    setEmpty(false)
  }

  function move(e: React.PointerEvent) {
    if (!drawing.current || !last.current) return
    const p = point(e)
    const ctx = canvasRef.current!.getContext('2d')!
    ctx.beginPath()
    ctx.moveTo(last.current.x, last.current.y)
    // curva suave usando el punto medio
    const mid = { x: (last.current.x + p.x) / 2, y: (last.current.y + p.y) / 2 }
    ctx.quadraticCurveTo(last.current.x, last.current.y, mid.x, mid.y)
    ctx.lineTo(p.x, p.y)
    ctx.stroke()
    last.current = p
  }

  function up() {
    drawing.current = false
    last.current = null
  }

  function clear() {
    const c = canvasRef.current!
    c.getContext('2d')!.clearRect(0, 0, c.width, c.height)
    setEmpty(true)
  }

  function save() {
    trimmed(canvasRef.current!).toBlob((b) => b && onSave(b), 'image/png')
  }

  return (
    <div className="px-5 pb-2">
      <div className="relative">
        <canvas
          ref={canvasRef}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          className="h-52 w-full touch-none rounded-2xl bg-slate-50 ring-1 ring-slate-200"
        />
        {empty && <p className="pointer-events-none absolute inset-0 grid place-items-center text-slate-400">Firme aquí con el dedo</p>}
        <div className="pointer-events-none absolute right-6 bottom-10 left-6 border-b border-dashed border-slate-300" />
      </div>
      <div className="mt-3 grid grid-cols-[auto_1fr] gap-2">
        <Button variant="secondary" onClick={empty ? onCancel : clear} disabled={saving}>
          {empty ? 'Cancelar' : 'Borrar'}
        </Button>
        <Button onClick={save} disabled={empty || saving} icon="check">
          {saving ? 'Guardando…' : 'Guardar firma'}
        </Button>
      </div>
    </div>
  )
}

/** Recorta el lienzo a la zona firmada (con un pequeño margen) para que la firma se vea grande en el PDF. */
function trimmed(src: HTMLCanvasElement) {
  const ctx = src.getContext('2d')!
  const { width, height } = src
  const data = ctx.getImageData(0, 0, width, height).data
  let minX = width, minY = height, maxX = -1, maxY = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 0) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  if (maxX < 0) return src
  const pad = Math.round(Math.min(width, height) * 0.04)
  minX = Math.max(0, minX - pad)
  minY = Math.max(0, minY - pad)
  maxX = Math.min(width - 1, maxX + pad)
  maxY = Math.min(height - 1, maxY + pad)
  const out = document.createElement('canvas')
  out.width = maxX - minX + 1
  out.height = maxY - minY + 1
  out.getContext('2d')!.drawImage(src, minX, minY, out.width, out.height, 0, 0, out.width, out.height)
  return out
}
