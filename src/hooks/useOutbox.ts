import { useCallback, useEffect, useRef, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { addToQueue, creates, isRetryable, listQueue, merge, needs, removeFromQueue, saveInQueue, sendChange, type Change, type QueuedChange } from '../data/outbox'

interface Waiter {
  resolve: () => void
  reject: (e: unknown) => void
}

/**
 * Sin red, escribir en un mismo campo generaría decenas de cambios: se juntan en
 * uno. Solo si nadie está subiendo la cola en este momento, ni en otra pestaña.
 */
async function joinLast(userId: string, change: Change): Promise<number | null> {
  if (!navigator.locks) return null
  return navigator.locks.request('bolty-subida', { ifAvailable: true }, async (lock) => {
    if (!lock) return null
    const last = (await listQueue(userId)).at(-1)
    const joined = last && !last.failed ? merge(last.change, change) : null
    if (!last || !joined) return null
    await saveInQueue({ ...last, change: joined })
    return last.seq
  })
}

/** Sube la cola de cambios: al momento si hay red, y si no, en cuanto vuelva. */
export function useOutbox(db: SupabaseClient, userId: string, onSent: (c: Change, reference?: string) => void) {
  const [pending, setPending] = useState(0)
  const [failed, setFailed] = useState(0)
  const running = useRef<Promise<void> | null>(null)
  const waiters = useRef(new Map<number, Waiter>())
  const sent = useRef(onSent)
  useEffect(() => {
    sent.current = onSent
  })

  const count = useCallback(async () => {
    const q = await listQueue(userId).catch(() => [] as QueuedChange[])
    setPending(q.filter((x) => !x.failed).length)
    setFailed(q.filter((x) => x.failed).length)
  }, [userId])

  const run = useCallback(async () => {
    for (;;) {
      if (!navigator.onLine) return
      const { data } = await db.auth.getSession()
      if (data.session?.user.id !== userId) return
      const queue = await listQueue(userId)
      const item = queue.find((x) => !x.failed)
      if (!item) return
      const waiter = waiters.current.get(item.seq)
      try {
        // Si depende de algo que fue rechazado, espera con ello (no se pierde)
        const parents = needs(item.change)
        if (queue.some((x) => x.failed && parents.includes(creates(x.change) ?? '-'))) throw { code: 'PARENT', message: 'Depende de algo que aún no se ha podido subir' }
        const res = await sendChange(db, item.companyId, item.change)
        await removeFromQueue(item.seq)
        sent.current(item.change, res.reference)
        waiter?.resolve()
      } catch (e) {
        if (isRetryable(e)) return
        if (waiter) await removeFromQueue(item.seq)
        else await saveInQueue({ ...item, failed: String((e as { message?: string })?.message ?? 'Error') })
        waiter?.reject(e)
      } finally {
        waiters.current.delete(item.seq)
        await count()
      }
    }
  }, [db, userId, count])

  const flush = useCallback(() => {
    // Una sola subida a la vez, también entre pestañas
    running.current ??= (navigator.locks ? navigator.locks.request('bolty-subida', () => run()) : run())
      .catch(() => {})
      .finally(() => {
        running.current = null
      }) as Promise<void>
    return running.current
  }, [run])

  /**
   * Guarda el cambio en el móvil y espera un poco a que suba. Si no hay red,
   * termina igualmente: ya está a salvo. Solo falla si el servidor lo rechaza.
   */
  const enqueue = useCallback(
    async (companyId: string, change: Change) => {
      let seq: number
      try {
        seq = (navigator.onLine ? null : await joinLast(userId, change)) ?? (await addToQueue({ userId, companyId, change }))
      } catch {
        // Navegador sin almacén local (modo privado): se envía directamente
        const res = await sendChange(db, companyId, change)
        sent.current(change, res.reference)
        return
      }
      await count()
      if (!navigator.onLine) return
      await new Promise<void>((resolve, reject) => {
        const t = setTimeout(() => {
          waiters.current.delete(seq)
          resolve()
        }, 5000)
        const end = <A extends unknown[]>(fn: (...a: A) => void) => (...a: A) => {
          clearTimeout(t)
          fn(...a)
        }
        waiters.current.set(seq, { resolve: end(resolve), reject: end(reject) })
        // Si ya había una subida acabando, se lanza otra para no dejar este cambio atrás
        flush()
          .then(() => (waiters.current.has(seq) ? flush() : undefined))
          .then(() => {
            if (waiters.current.delete(seq)) end(resolve)()
          })
      })
    },
    [db, userId, flush, count],
  )

  const retryFailed = useCallback(async () => {
    for (const q of await listQueue(userId)) if (q.failed) await saveInQueue({ ...q, failed: undefined })
    await count()
    await flush()
  }, [userId, count, flush])

  const discard = useCallback(
    async (onlyFailed: boolean) => {
      for (const q of await listQueue(userId)) if (!onlyFailed || q.failed) await removeFromQueue(q.seq)
      await count()
    },
    [userId, count],
  )

  useEffect(() => {
    count().then(flush)
    const onVisible = () => {
      if (document.visibilityState === 'visible') flush()
    }
    window.addEventListener('online', flush)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('online', flush)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [count, flush])

  useEffect(() => {
    if (!pending) return
    const t = setInterval(flush, 20000)
    return () => clearInterval(t)
  }, [pending, flush])

  return { pending, failed, enqueue, flush, retryFailed, discard }
}
