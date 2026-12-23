import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'

/** Texto del buscador, guardado en la dirección: al volver de una ficha sigue ahí. */
export function useSearch() {
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const setQuery = useCallback(
    (q: string) =>
      setParams(
        (p) => {
          const next = new URLSearchParams(p)
          if (q) next.set('q', q)
          else next.delete('q')
          return next
        },
        { replace: true },
      ),
    [setParams],
  )
  return [query, setQuery] as const
}
