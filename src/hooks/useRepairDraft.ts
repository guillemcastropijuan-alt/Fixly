import { useCallback, useEffect, useRef, useState } from 'react'
import type { Repair } from '../types'
import { useData, type RepairPatch } from '../data/api'
import { dropUnsaved, keepUnsaved, readUnsaved } from '../lib/unsaved'

const EDITABLE = ['problem', 'diagnosis', 'workDone', 'parts', 'laborCost', 'partsCost', 'internalNotes'] as const

function diff(draft: Repair, saved: Repair) {
  const patch: RepairPatch = {}
  for (const k of EDITABLE) if ((draft[k] ?? '') !== (saved[k] ?? '')) Object.assign(patch, { [k]: draft[k] })
  return patch
}

export type SaveState = 'saved' | 'saving' | 'pending'

/**
 * Ficha de reparación con guardado automático: al dejar de escribir, al salir de
 * un campo y al cambiar de app. Hasta que el cambio no está guardado (o en la cola
 * de subida), queda una copia por si se cierra la app a medias.
 */
export function useRepairDraft(repair: Repair) {
  const { updateRepair } = useData()
  const [draft, setDraft] = useState<Repair>(() => ({ ...repair, ...readUnsaved<Repair>(repair.id) }))
  const [state, setState] = useState<SaveState>('saved')
  const latest = useRef({ draft, repair })
  const busy = useRef(false)
  useEffect(() => {
    latest.current = { draft, repair }
  })

  const save = useCallback(async () => {
    if (busy.current) return
    const { draft: d, repair: r } = latest.current
    const patch = diff(d, r)
    if (!Object.keys(patch).length) {
      dropUnsaved(r.id)
      setState('saved')
      return
    }
    keepUnsaved(r.id, patch)
    busy.current = true
    setState('saving')
    try {
      await updateRepair(r.id, patch)
      // Si se ha seguido escribiendo mientras tanto, esa parte sigue pendiente
      const newer = diff(latest.current.draft, { ...r, ...patch })
      if (Object.keys(newer).length) keepUnsaved(r.id, newer)
      else dropUnsaved(r.id)
      setState(Object.keys(newer).length ? 'pending' : 'saved')
    } catch {
      setState('pending')
    } finally {
      busy.current = false
    }
  }, [updateRepair])

  useEffect(() => {
    if (!Object.keys(diff(draft, latest.current.repair)).length) return
    keepUnsaved(draft.id, diff(draft, latest.current.repair))
    const t = setTimeout(save, 900)
    return () => clearTimeout(t)
  }, [draft, save])

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') save()
    }
    window.addEventListener('online', save)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      window.removeEventListener('online', save)
      document.removeEventListener('visibilitychange', onHide)
      save() // al salir de la ficha
    }
  }, [save])

  const set = <K extends keyof Repair>(key: K, value: Repair[K]) => setDraft((d) => ({ ...d, [key]: value }))
  // Lo que no se edita aquí (número, estado, visita) sale siempre de la reparación actual
  const current: Repair = { ...repair }
  for (const k of EDITABLE) Object.assign(current, { [k]: draft[k] })
  return { draft: current, set, save, state }
}
