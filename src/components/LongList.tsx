import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { List } from './ui'

const STEP = 60
// Cuántas filas había a la vista en cada pantalla, para volver atrás al mismo sitio
const shown = new Map<string, number>()

/** Lista que va mostrando más filas al bajar. Con miles de clientes sigue yendo fluida. */
export function LongList<T>({ items, row }: { items: T[]; row: (item: T) => ReactNode }) {
  const { key } = useLocation()
  const [count, setCount] = useState(() => shown.get(key) ?? STEP)
  const end = useRef<HTMLButtonElement>(null)
  const more = items.length > count

  useEffect(() => {
    shown.set(key, count)
  }, [key, count])

  useEffect(() => {
    if (!more || !end.current) return
    const seen = new IntersectionObserver((e) => e[0].isIntersecting && setCount((c) => c + STEP), { rootMargin: '600px' })
    seen.observe(end.current)
    return () => seen.disconnect()
  }, [more, count])

  return (
    <>
      <List>{items.slice(0, count).map(row)}</List>
      {more && (
        <button ref={end} onClick={() => setCount((c) => c + STEP)} className="mt-2 h-12 w-full text-sm font-semibold text-brand">
          Ver más ({items.length - count})
        </button>
      )}
    </>
  )
}
