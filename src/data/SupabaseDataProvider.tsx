import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import type { Appliance, Attachment, Client, CompanySettings, Quote, Repair, RepairStatus } from '../types'
import { DataContext, type DataApi, type NewAppliance, type NewClient, type NewQuote, type NewRepair, type QuotePatch, type RepairPatch } from './api'
import { fromAppliance, fromApplianceFields, fromClient, fromCompany, fromRepairPatch, toAppliance, toClient, toCompany, toQuote, toRepair } from './mappers'
import { clearUnsaved } from '../lib/unsaved'
import { isoDay, type ImportBatch } from '../lib/transfer/buildImport'
import { idb } from '../lib/idb'
import { NO_REFERENCE, uid } from '../lib/format'
import { useOutbox } from '../hooks/useOutbox'
import { applyChange, isRetryable, listQueue, type Change } from './outbox'
import { OnboardingPage } from '../pages/OnboardingPage'
import { FullScreenMessage } from '../components/FullScreenMessage'
import { Toast } from '../components/Toast'

// Datos reales en Supabase. Todas las consultas pasan por las políticas RLS:
// aunque el código pidiera datos de otra empresa, la base de datos no los devolvería.

interface Loaded {
  companyId: string
  company: CompanySettings
  clients: Client[]
  appliances: Appliance[]
  repairs: Repair[]
  quotes: Quote[]
  hasAgenda: boolean
  hasBranding: boolean
  hasPayments: boolean
}

type Phase = { kind: 'loading' } | { kind: 'no-company' } | { kind: 'error'; message: string } | { kind: 'ready'; data: Loaded }

const PAGE = 1000
const NO_REPAIRS: Repair[] = []

/** Supabase devuelve como mucho 1000 filas por consulta: se piden por páginas hasta tenerlas todas. */
async function allRows(db: SupabaseClient, table: string, companyId: string, order: { column: string; ascending: boolean }, select = '*') {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows: any[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from(table)
      .select(select)
      .eq('company_id', companyId)
      .order(order.column, { ascending: order.ascending })
      .order('id') // desempate fijo para no repetir ni saltar filas entre páginas
      .range(from, from + PAGE - 1)
    if (error) throw error
    rows.push(...data)
    if (data.length < PAGE) return rows
  }
}

async function loadAll(db: SupabaseClient, userId: string): Promise<Phase> {
  // Sin una sesión válida la base de datos respondería "vacío", no "error"
  const { data: auth } = await db.auth.getSession()
  if (auth.session?.user.id !== userId) throw new Error('network')
  const { data: members, error: mErr } = await db
    .from('company_members')
    .select('company_id')
    .eq('user_id', userId)
    .order('created_at')
    .limit(1)
  if (mErr) throw mErr
  if (!members?.length) return { kind: 'no-company' }
  const companyId = members[0].company_id as string

  const [company, clients, appliances, repairs, quotes, agenda, payments] = await Promise.all([
    db.from('companies').select('*').eq('id', companyId).single(),
    allRows(db, 'clients', companyId, { column: 'name', ascending: true }),
    allRows(db, 'appliances', companyId, { column: 'created_at', ascending: false }),
    allRows(db, 'repairs', companyId, { column: 'created_at', ascending: false }),
    allRows(db, 'quotes', companyId, { column: 'created_at', ascending: false }, '*, quote_items(*)'),
    // ¿Está aplicada la migración de la agenda? Si no, la app sigue funcionando sin ella.
    db.from('repairs').select('visit_at').limit(1),
    db.from('repairs').select('paid_at').limit(1),
  ])
  if (company.error) throw company.error
  for (const probe of [agenda, payments]) if (probe.error && isRetryable(probe.error)) throw probe.error

  return {
    kind: 'ready',
    data: {
      companyId,
      company: toCompany(company.data!),
      clients: clients.map(toClient),
      appliances: appliances.map(toAppliance),
      repairs: repairs.map(toRepair),
      quotes: quotes.map(toQuote),
      hasAgenda: !agenda.error,
      hasBranding: 'logo' in company.data!,
      hasPayments: !payments.error,
    },
  }
}

async function readSnapshot(userId: string) {
  return ((await idb('snapshot', 'readonly', (st) => st.get(userId)).catch(() => null)) as Loaded | null) ?? null
}

function errorText(e: unknown) {
  const msg = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : ''
  if (/fetch|network|load failed|timeout/i.test(msg)) return 'Sin conexión. Revisa internet e inténtalo de nuevo.'
  return msg ? `No se ha podido guardar: ${msg}` : 'No se ha podido guardar.'
}

export function SupabaseDataProvider({ db, session, children }: { db: SupabaseClient; session: Session; children: ReactNode }) {
  const userId = session.user.id
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' })
  const [toast, setToast] = useState<string | null>(null)

  // Datos del servidor, más los cambios que aún están en la cola de este móvil.
  // Se mira la cola antes y después de cargar para no perder nada por el camino.
  const edits = useRef(0)
  const lastLoad = useRef(0)
  const fetchAll = useCallback(async () => {
    lastLoad.current = Date.now()
    const queue = () => listQueue(userId).catch(() => [])
    const before = await queue()
    // Si se cambia algo mientras se carga, lo cargado ya es viejo: se vuelve a pedir
    const fresh = async () => {
      for (let i = 0; ; i++) {
        const start = edits.current
        const p = await loadAll(db, userId)
        if (start === edits.current || i === 2) return p
      }
    }
    const loading = fresh().then(async (p): Promise<Phase> => {
      if (p.kind !== 'ready') return p
      const seen = new Map([...before, ...(await queue())].map((q) => [q.seq, q.change]))
      return { kind: 'ready', data: [...seen.values()].reduce<Loaded>(applyChange, p.data) }
    })
    try {
      // Con mala cobertura no se espera más de 8 s si hay una copia en el móvil
      let slow = false
      const timer = setTimeout(async () => {
        slow = true
        const copy = await readSnapshot(userId)
        if (slow && copy) setPhase((p) => (p.kind === 'ready' ? p : { kind: 'ready', data: before.map((q) => q.change).reduce<Loaded>(applyChange, copy) }))
      }, navigator.onLine ? 8000 : 0)
      const result = await loading.finally(() => {
        slow = false
        clearTimeout(timer)
      })
      setPhase(result)
    } catch (e) {
      const copy = isRetryable(e) ? await readSnapshot(userId) : null
      setPhase((p) => {
        if (p.kind === 'ready') return p // ya se está trabajando: mejor lo que hay
        if (copy) return { kind: 'ready', data: before.map((q) => q.change).reduce<Loaded>(applyChange, copy) }
        return { kind: 'error', message: errorText(e).replace('No se ha podido guardar', 'No se han podido cargar los datos') }
      })
    }
  }, [db, userId])
  const reload = useCallback(() => {
    setPhase({ kind: 'loading' })
    fetchAll()
  }, [fetchAll])

  useEffect(() => {
    fetchAll()
  }, [fetchAll])

  const data = phase.kind === 'ready' ? phase.data : null
  const companyId = data?.companyId ?? ''
  const repairs = data?.repairs ?? NO_REPAIRS
  const hasPayments = data?.hasPayments ?? false

  const patchData = useCallback((fn: (d: Loaded) => Loaded) => {
    edits.current++
    setPhase((p) => (p.kind === 'ready' ? { kind: 'ready', data: fn(p.data) } : p))
  }, [])

  const fail = useCallback((e: unknown): never => {
    setToast(errorText(e))
    throw e
  }, [])

  // ---------- Trabajar sin cobertura ----------
  const onSent = useCallback(
    (c: Change, reference?: string) => {
      if (c.type === 'addRepair' && reference) patchData((d) => ({ ...d, repairs: d.repairs.map((r) => (r.id === c.repair.id ? { ...r, reference } : r)) }))
      if (c.type === 'addQuote' && reference) patchData((d) => ({ ...d, quotes: d.quotes.map((q) => (q.id === c.quote.id ? { ...q, reference } : q)) }))
    },
    [patchData],
  )
  const { pending, failed, enqueue, flush, retryFailed, discard } = useOutbox(db, userId, onSent)

  // Copia de los datos en el móvil, para poder abrir la app sin conexión
  useEffect(() => {
    if (!data) return
    const t = setTimeout(() => {
      idb('snapshot', 'readwrite', (st) => st.put(data, userId)).catch(() => {})
    }, 800)
    return () => clearTimeout(t)
  }, [data, userId])

  // Al volver la red: subir lo pendiente y traer lo nuevo
  const wasOffline = useRef(!navigator.onLine)
  useEffect(() => {
    const off = () => {
      wasOffline.current = true
    }
    const on = () => {
      if (wasOffline.current) flush().then(fetchAll)
      wasOffline.current = false
    }
    // Al volver a la app tras un rato, trae lo que se haya hecho desde otro aparato
    const back = () => {
      if (document.visibilityState === 'visible' && navigator.onLine && Date.now() - lastLoad.current > 120_000) flush().then(fetchAll)
    }
    window.addEventListener('offline', off)
    window.addEventListener('online', on)
    document.addEventListener('visibilitychange', back)
    return () => {
      document.removeEventListener('visibilitychange', back)
      window.removeEventListener('offline', off)
      window.removeEventListener('online', on)
    }
  }, [flush, fetchAll])

  /** Cambio que funciona sin red: se ve al momento y sube cuando pueda. */
  const change = useCallback(
    async (c: Change) => {
      patchData((d) => applyChange(d, c))
      try {
        await enqueue(companyId, c)
      } catch (e) {
        await fetchAll() // el servidor lo ha rechazado: se vuelve a lo que hay de verdad
        fail(e)
      }
    },
    [patchData, enqueue, companyId, fetchAll, fail],
  )

  /** Lo que no se puede dejar para luego (borrar, presupuestos…) necesita red y la cola vacía. */
  const needsNetwork = useCallback(async () => {
    if (navigator.onLine) {
      await flush()
      if (!(await listQueue(userId).catch(() => [])).some((q) => !q.failed)) return
    }
    fail(new Error('network'))
  }, [flush, userId, fail])

  /**
   * Las filas de fotos se borran en cascada, pero los archivos no: se apuntan antes
   * y se quitan después. Si eso falla solo queda un archivo suelto, sin dueño visible.
   */
  const withFiles = useCallback(
    async (repairIds: string[], remove: () => Promise<void>) => {
      const paths: string[] = []
      for (let i = 0; i < repairIds.length; i += 100) {
        const { data: rows, error } = await db.from('repair_attachments').select('storage_path').in('repair_id', repairIds.slice(i, i + 100))
        if (error) return fail(error)
        paths.push(...rows.map((r) => r.storage_path as string))
      }
      await remove()
      for (let i = 0; i < paths.length; i += 100) await db.storage.from('attachments').remove(paths.slice(i, i + 100)).catch(() => {})
    },
    [db, fail],
  )

  const addClient = useCallback(
    async (input: NewClient) => {
      const client: Client = { ...input, id: uid(), createdAt: new Date().toISOString() }
      await change({ type: 'addClient', client })
      return client
    },
    [change],
  )

  const updateClient = useCallback(
    async (id: string, input: NewClient) => {
      await needsNetwork()
      const row = fromClient(input, companyId)
      delete (row as Record<string, unknown>).company_id
      const { error } = await db.from('clients').update(row).eq('id', id)
      if (error) return fail(error)
      patchData((d) => ({ ...d, clients: d.clients.map((c) => (c.id === id ? { ...c, ...input } : c)) }))
    },
    [needsNetwork, db, companyId, patchData, fail],
  )

  const deleteClient = useCallback(
    async (id: string) => {
      await needsNetwork()
      // La base de datos borra en cascada sus equipos, reparaciones y presupuestos
      await withFiles(repairs.filter((r) => r.clientId === id).map((r) => r.id), async () => {
        const { error } = await db.from('clients').delete().eq('id', id)
        if (error) fail(error)
      })
      patchData((d) => ({
        ...d,
        clients: d.clients.filter((c) => c.id !== id),
        appliances: d.appliances.filter((a) => a.clientId !== id),
        repairs: d.repairs.filter((r) => r.clientId !== id),
        quotes: d.quotes.filter((q) => q.clientId !== id),
      }))
    },
    [needsNetwork, withFiles, repairs, db, patchData, fail],
  )

  const updateAppliance = useCallback(
    async (id: string, input: Omit<NewAppliance, 'clientId'>) => {
      await needsNetwork()
      const { error } = await db.from('appliances').update(fromApplianceFields(input)).eq('id', id)
      if (error) return fail(error)
      patchData((d) => ({ ...d, appliances: d.appliances.map((a) => (a.id === id ? { ...a, ...input } : a)) }))
    },
    [needsNetwork, db, patchData, fail],
  )

  const deleteAppliance = useCallback(
    async (id: string) => {
      await needsNetwork()
      await withFiles(repairs.filter((r) => r.applianceId === id).map((r) => r.id), async () => {
        const { error } = await db.from('appliances').delete().eq('id', id)
        if (error) fail(error)
      })
      patchData((d) => {
        const gone = new Set(d.repairs.filter((r) => r.applianceId === id).map((r) => r.id))
        return {
          ...d,
          appliances: d.appliances.filter((a) => a.id !== id),
          repairs: d.repairs.filter((r) => !gone.has(r.id)),
          quotes: d.quotes.map((q) => (q.repairId && gone.has(q.repairId) ? { ...q, repairId: undefined } : q)),
        }
      })
    },
    [needsNetwork, withFiles, repairs, db, patchData, fail],
  )

  const deleteRepair = useCallback(
    async (id: string) => {
      await needsNetwork()
      await withFiles([id], async () => {
        const { error } = await db.from('repairs').delete().eq('id', id)
        if (error) fail(error)
      })
      patchData((d) => ({
        ...d,
        repairs: d.repairs.filter((r) => r.id !== id),
        quotes: d.quotes.map((q) => (q.repairId === id ? { ...q, repairId: undefined } : q)),
      }))
    },
    [needsNetwork, withFiles, db, patchData, fail],
  )

  const addAppliance = useCallback(
    async (input: NewAppliance) => {
      const appliance: Appliance = { ...input, id: uid(), createdAt: new Date().toISOString() }
      await change({ type: 'addAppliance', appliance })
      return appliance
    },
    [change],
  )

  const addRepair = useCallback(
    async (input: NewRepair) => {
      // El número (R-AAAA-0001) lo asigna la base de datos al subirla.
      const repair: Repair = { ...input, id: uid(), reference: NO_REFERENCE, createdAt: new Date().toISOString(), laborCost: 0, partsCost: 0, status: 'pendiente' }
      await change({ type: 'addRepair', repair })
      return repair
    },
    [change],
  )

  const updateRepair = useCallback((id: string, patch: RepairPatch) => change({ type: 'updateRepair', id, patch }), [change])

  const setRepairStatus = useCallback((id: string, status: RepairStatus) => updateRepair(id, { status }), [updateRepair])

  const updateCompany = useCallback(
    async (patch: Partial<CompanySettings>) => {
      await needsNetwork()
      const { error } = await db.from('companies').update(fromCompany(patch)).eq('id', companyId)
      if (error) return fail(error)
      patchData((d) => ({ ...d, company: { ...d.company, ...patch } }))
    },
    [needsNetwork, db, companyId, patchData, fail],
  )

  const defaultVat = data?.company.defaultVat ?? 21
  const addQuote = useCallback(
    async (input: NewQuote) => {
      const now = new Date()
      // El número (P-AAAA-0001) lo asigna la base de datos al subirlo.
      const quote: Quote = {
        id: uid(),
        reference: NO_REFERENCE,
        clientId: input.clientId,
        repairId: input.repairId,
        description: input.description ?? '',
        vatRate: input.vatRate ?? defaultVat,
        status: 'borrador',
        issuedOn: isoDay(now),
        items: input.items ?? [],
        createdAt: now.toISOString(),
      }
      await change({ type: 'addQuote', quote })
      return quote
    },
    [change, defaultVat],
  )

  const updateQuote = useCallback((id: string, patch: QuotePatch) => change({ type: 'updateQuote', id, patch }), [change])

  const deleteQuote = useCallback(
    async (id: string) => {
      await needsNetwork()
      const { error } = await db.from('quotes').delete().eq('id', id)
      if (error) return fail(error)
      patchData((d) => ({ ...d, quotes: d.quotes.filter((q) => q.id !== id) }))
    },
    [needsNetwork, db, patchData, fail],
  )

  // ---------- Fotos y firma: archivos en el bucket privado "attachments" ----------
  // Ruta: <empresa>/<reparación>/<archivo>. Las políticas de Storage solo dejan
  // tocar archivos cuya primera carpeta sea una empresa del usuario.
  const listAttachments = useCallback(
    async (repairId: string): Promise<Attachment[]> => {
      const load = async () => {
        const { data: rows, error } = await db.from('repair_attachments').select('*').eq('repair_id', repairId).order('created_at')
        if (error) throw error
        if (!rows.length) return []
        const { data: signed, error: sErr } = await db.storage.from('attachments').createSignedUrls(rows.map((r) => r.storage_path), 60 * 60)
        if (sErr) throw sErr
        const urlByPath = new Map(signed.map((x) => [x.path, x.signedUrl]))
        return rows.map((r): Attachment => ({
          id: r.id,
          repairId: r.repair_id,
          fileName: r.file_name,
          mimeType: r.mime_type ?? undefined,
          storagePath: r.storage_path,
          url: urlByPath.get(r.storage_path) ?? '',
          createdAt: r.created_at,
        }))
      }
      const before = await listQueue(userId).catch(() => [])
      let saved: Attachment[] = []
      if (navigator.onLine) {
        try {
          saved = await load()
        } catch (e) {
          if (!isRetryable(e)) return fail(e)
        }
      }
      // Más las que siguen en este móvil, menos las que se han borrado
      const deleted = new Set<string>()
      for (const { change: c } of before) {
        if (c.type === 'addPhoto' && c.attachment.repairId === repairId && !saved.some((x) => x.id === c.attachment.id))
          saved.push({ ...c.attachment, url: URL.createObjectURL(new Blob([c.bytes], { type: c.attachment.mimeType })) })
        if (c.type === 'deletePhoto') deleted.add(c.id)
      }
      return saved.filter((x) => !deleted.has(x.id))
    },
    [db, userId, fail],
  )

  const addAttachment = useCallback(
    async (repairId: string, file: Blob, fileName: string): Promise<Attachment> => {
      const id = uid()
      const ext = fileName.includes('.') ? fileName.split('.').pop()!.toLowerCase() : 'jpg'
      const attachment = { id, repairId, fileName, mimeType: file.type, storagePath: `${companyId}/${repairId}/${id}.${ext}`, createdAt: new Date().toISOString() }
      await change({ type: 'addPhoto', attachment, bytes: await file.arrayBuffer() })
      return { ...attachment, url: URL.createObjectURL(file) }
    },
    [companyId, change],
  )

  const deleteAttachment = useCallback((att: Attachment) => change({ type: 'deletePhoto', id: att.id, repairId: att.repairId, storagePath: att.storagePath }), [change])

  // ---------- Importación ----------
  const removeBatch = useCallback(
    async (batch: ImportBatch) => {
      for (const [table, list] of [['repairs', batch.repairs], ['appliances', batch.appliances], ['clients', batch.clients]] as const) {
        for (let i = 0; i < list.length; i += 100) {
          const { error } = await db.from(table).delete().in('id', list.slice(i, i + 100).map((x) => x.id))
          if (error) throw error
        }
      }
    },
    [db],
  )

  const importBatch = useCallback(
    async (batch: ImportBatch, onProgress?: (done: number, total: number) => void) => {
      await needsNetwork()
      const total = batch.clients.length + batch.appliances.length + batch.repairs.length
      const steps = [
        ['clients', batch.clients.map((c) => ({ id: c.id, ...fromClient(c, companyId) }))],
        ['appliances', batch.appliances.map((a) => ({ id: a.id, ...fromAppliance(a, companyId) }))],
        ['repairs', batch.repairs.map((r) => ({ id: r.id, company_id: companyId, created_at: r.createdAt, ...fromRepairPatch(hasPayments ? r : { ...r, paidAt: undefined }), ...(hasPayments ? { paid_at: r.paidAt ?? null } : {}), diagnosis: r.diagnosis ?? null, work_done: r.workDone ?? null, parts: r.parts ?? null, internal_notes: r.internalNotes ?? null }))],
      ] as const
      let done = 0
      try {
        for (const [table, rows] of steps) {
          for (let i = 0; i < rows.length; i += 500) {
            const chunk = rows.slice(i, i + 500)
            const { error } = await db.from(table).insert(chunk)
            if (error) throw error
            done += chunk.length
            onProgress?.(done, total)
          }
        }
      } catch (e) {
        await removeBatch(batch).catch(() => {})
        return fail(e)
      }
      // Se recarga para traer los números de reparación que asigna la base de datos
      await fetchAll()
    },
    [needsNetwork, db, companyId, hasPayments, removeBatch, fetchAll, fail],
  )

  const undoImport = useCallback(
    async (batch: ImportBatch) => {
      await needsNetwork()
      try {
        await removeBatch(batch)
      } catch (e) {
        await fetchAll()
        return fail(e)
      }
      await fetchAll()
    },
    [needsNetwork, removeBatch, fetchAll, fail],
  )

  const signOut = useCallback(async () => {
    const waiting = (await listQueue(userId).catch(() => [])).length
    if (waiting && !confirm(`Hay ${waiting} ${waiting === 1 ? 'cambio' : 'cambios'} sin subir. Si cierras sesión se ${waiting === 1 ? 'perderá' : 'perderán'}. ¿Cerrar igualmente?`)) return
    const { error } = await db.auth.signOut()
    if (error) {
      setToast('Para cerrar sesión hace falta conexión.')
      return
    }
    // En el móvil no debe quedar ningún dato de clientes
    clearUnsaved()
    await discard(false).catch(() => {})
    await idb('snapshot', 'readwrite', (st) => st.delete(userId)).catch(() => {})
  }, [db, userId, discard])

  const discardFailed = useCallback(async () => {
    await discard(true)
    await fetchAll()
  }, [discard, fetchAll])

  const api = useMemo<DataApi | null>(
    () =>
      data && {
        mode: 'cloud',
        hasAgenda: data.hasAgenda,
        hasBranding: data.hasBranding,
        hasPayments: data.hasPayments ?? false,
        pending,
        failed,
        retryFailed,
        discardFailed,
        company: data.company,
        clients: data.clients,
        appliances: data.appliances,
        repairs: data.repairs,
        quotes: data.quotes,
        addClient,
        updateClient,
        deleteClient,
        addAppliance,
        updateAppliance,
        deleteAppliance,
        addRepair,
        updateRepair,
        setRepairStatus,
        deleteRepair,
        updateCompany,
        addQuote,
        updateQuote,
        deleteQuote,
        listAttachments,
        addAttachment,
        deleteAttachment,
        importBatch,
        undoImport,
        userEmail: session.user.email,
        signOut,
      },
    [data, pending, failed, retryFailed, discardFailed, addClient, updateClient, deleteClient, addAppliance, updateAppliance, deleteAppliance, addRepair, updateRepair, setRepairStatus, deleteRepair, updateCompany, addQuote, updateQuote, deleteQuote, listAttachments, addAttachment, deleteAttachment, importBatch, undoImport, session.user.email, signOut],
  )

  if (phase.kind === 'loading') return <FullScreenMessage loading title="Cargando…" />
  if (phase.kind === 'error')
    return <FullScreenMessage title="Algo ha fallado" text={phase.message} action={{ label: 'Reintentar', onClick: reload }} secondary={{ label: 'Cerrar sesión', onClick: signOut }} />
  if (phase.kind === 'no-company') return <OnboardingPage db={db} email={session.user.email} onCreated={reload} onSignOut={signOut} />

  return (
    <DataContext.Provider value={api}>
      {children}
      <Toast message={toast} onClose={() => setToast(null)} />
    </DataContext.Provider>
  )
}
