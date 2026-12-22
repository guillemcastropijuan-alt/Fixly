import { useCallback, useEffect, useState } from 'react'
import type { Attachment } from '../types'
import { useData } from '../data/api'
import { useOnline } from './useOnline'

/** Carga las fotos y la firma de una reparación. */
export function useAttachments(repairId: string) {
  const { listAttachments } = useData()
  const [items, setItems] = useState<Attachment[] | null>(null)
  const reload = useCallback(() => {
    listAttachments(repairId)
      .then(setItems)
      .catch(() => setItems([]))
  }, [listAttachments, repairId])
  const online = useOnline()
  useEffect(reload, [reload, online])
  return { items, setItems, reload }
}

