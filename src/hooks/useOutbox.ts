import { useCallback, useEffect, useRef, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { addToQueue, isRetryable, listQueue, removeFromQueue, saveInQueue, sendChange, type Change, type QueuedChange } from '../data/outbox'

interface Waiter {
  resolve: () => void
  reject: (e: unknown) => void
}

function repairOf(c: Change) {
  if (c.type === 'updateRepair') return c.id
  if (c.type === 'addPhoto') return c.attachment.repairId
  return c.type === 'deletePhoto' ? c.repairId : undefined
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
        // Si su reparación fue rechazada, este cambio espera con ella (no se pierde)
        const parent = repairOf(item.change)
        if (parent && queue.some((x) => x.failed && x.change.type === 'addRepair' && x.change.repair.id === parent)) throw { code: 'PARENT', message: 'La reparación aún no se ha podido subir' }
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
        seq = await addToQueue({ userId, companyId, change })
      } catch {
        // Navegador sin almacén local (modo privado): se envía directamente
        const res = await sendChange(db, companyId, change)
        sent.current(change, res.reference)
        return
      }
      setPending((n) => n + 1)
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
    [db, userId, flush],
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
