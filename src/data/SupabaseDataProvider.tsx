import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import type { Appliance, Attachment, Client, CompanySettings, Quote, Repair, RepairStatus } from '../types'
import { DataContext, type DataApi, type NewAppliance, type NewClient, type NewQuote, type NewRepair, type QuotePatch, type RepairPatch } from './api'
import { fromAppliance, fromApplianceFields, fromClient, fromCompany, fromQuoteItems, fromQuotePatch, fromRepairPatch, toAppliance, toClient, toCompany, toQuote, toRepair } from './mappers'
import { deliveredAfter } from '../lib/warranty'
import { clearUnsaved } from '../lib/unsaved'
import type { ImportBatch } from '../lib/transfer/buildImport'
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
}

type Phase = { kind: 'loading' } | { kind: 'no-company' } | { kind: 'error'; message: string } | { kind: 'ready'; data: Loaded }

const PAGE = 1000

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
  const { data: members, error: mErr } = await db
    .from('company_members')
    .select('company_id')
    .eq('user_id', userId)
    .order('created_at')
    .limit(1)
  if (mErr) throw mErr
  if (!members?.length) return { kind: 'no-company' }
  const companyId = members[0].company_id as string

  const [company, clients, appliances, repairs, quotes, agenda] = await Promise.all([
    db.from('companies').select('*').eq('id', companyId).single(),
    allRows(db, 'clients', companyId, { column: 'name', ascending: true }),
    allRows(db, 'appliances', companyId, { column: 'created_at', ascending: false }),
    allRows(db, 'repairs', companyId, { column: 'created_at', ascending: false }),
    allRows(db, 'quotes', companyId, { column: 'created_at', ascending: false }, '*, quote_items(*)'),
    // ¿Está aplicada la migración de la agenda? Si no, la app sigue funcionando sin ella.
    db.from('repairs').select('visit_at').limit(1),
  ])
  if (company.error) throw company.error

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
    },
  }
}

function errorText(e: unknown) {
  const msg = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : ''
  if (/fetch|network/i.test(msg)) return 'Sin conexión. Revisa internet e inténtalo de nuevo.'
  return msg ? `No se ha podido guardar: ${msg}` : 'No se ha podido guardar.'
}

export function SupabaseDataProvider({ db, session, children }: { db: SupabaseClient; session: Session; children: ReactNode }) {
  const userId = session.user.id
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' })
  const [toast, setToast] = useState<string | null>(null)

  const fetchAll = useCallback(
    () =>
      loadAll(db, userId)
        .then(setPhase)
        .catch((e) => setPhase({ kind: 'error', message: errorText(e).replace('No se ha podido guardar', 'No se han podido cargar los datos') })),
    [db, userId],
  )
  const reload = useCallback(() => {
    setPhase({ kind: 'loading' })
    fetchAll()
  }, [fetchAll])

  useEffect(() => {
    fetchAll()
  }, [fetchAll])

  const data = phase.kind === 'ready' ? phase.data : null
  const companyId = data?.companyId ?? ''

  const patchData = useCallback((fn: (d: Loaded) => Loaded) => {
    setPhase((p) => (p.kind === 'ready' ? { kind: 'ready', data: fn(p.data) } : p))
  }, [])

  const fail = useCallback((e: unknown): never => {
    setToast(errorText(e))
    throw e
  }, [])

  const addClient = useCallback(
    async (input: NewClient) => {
      const { data: row, error } = await db.from('clients').insert(fromClient(input, companyId)).select().single()
      if (error) return fail(error)
      const client = toClient(row)
      patchData((d) => ({ ...d, clients: [client, ...d.clients] }))
      return client
    },
    [db, companyId, patchData, fail],
  )

  const updateClient = useCallback(
    async (id: string, input: NewClient) => {
      const row = fromClient(input, companyId)
      delete (row as Record<string, unknown>).company_id
      const { error } = await db.from('clients').update(row).eq('id', id)
      if (error) return fail(error)
      patchData((d) => ({ ...d, clients: d.clients.map((c) => (c.id === id ? { ...c, ...input } : c)) }))
    },
    [db, companyId, patchData, fail],
  )

  const deleteClient = useCallback(
    async (id: string) => {
      // La base de datos borra en cascada sus equipos, reparaciones y presupuestos
      const { error } = await db.from('clients').delete().eq('id', id)
      if (error) return fail(error)
      patchData((d) => ({
        ...d,
        clients: d.clients.filter((c) => c.id !== id),
        appliances: d.appliances.filter((a) => a.clientId !== id),
        repairs: d.repairs.filter((r) => r.clientId !== id),
        quotes: d.quotes.filter((q) => q.clientId !== id),
      }))
    },
    [db, patchData, fail],
  )

  const updateAppliance = useCallback(
    async (id: string, input: Omit<NewAppliance, 'clientId'>) => {
      const { error } = await db.from('appliances').update(fromApplianceFields(input)).eq('id', id)
      if (error) return fail(error)
      patchData((d) => ({ ...d, appliances: d.appliances.map((a) => (a.id === id ? { ...a, ...input } : a)) }))
    },
    [db, patchData, fail],
  )

  const deleteAppliance = useCallback(
    async (id: string) => {
      const { error } = await db.from('appliances').delete().eq('id', id)
      if (error) return fail(error)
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
    [db, patchData, fail],
  )

  const deleteRepair = useCallback(
    async (id: string) => {
      const { error } = await db.from('repairs').delete().eq('id', id)
      if (error) return fail(error)
      patchData((d) => ({
        ...d,
        repairs: d.repairs.filter((r) => r.id !== id),
        quotes: d.quotes.map((q) => (q.repairId === id ? { ...q, repairId: undefined } : q)),
      }))
    },
    [db, patchData, fail],
  )

  const addAppliance = useCallback(
    async (input: NewAppliance) => {
      const { data: row, error } = await db.from('appliances').insert(fromAppliance(input, companyId)).select().single()
      if (error) return fail(error)
      const appliance = toAppliance(row)
      patchData((d) => ({ ...d, appliances: [appliance, ...d.appliances] }))
      return appliance
    },
    [db, companyId, patchData, fail],
  )

  const addRepair = useCallback(
    async (input: NewRepair) => {
      // El número de referencia (R-AAAA-0001) lo asigna la base de datos.
      const { data: row, error } = await db
        .from('repairs')
        .insert({
          company_id: companyId,
          client_id: input.clientId,
          appliance_id: input.applianceId,
          problem: input.problem,
          internal_notes: input.internalNotes ?? null,
        })
        .select()
        .single()
      if (error) return fail(error)
      const repair = toRepair(row)
      patchData((d) => ({ ...d, repairs: [repair, ...d.repairs] }))
      return repair
    },
    [db, companyId, patchData, fail],
  )

  const updateRepair = useCallback(
    async (id: string, patch: RepairPatch) => {
      // Actualización optimista: se ve al instante y se deshace si falla.
      let previous: Repair | undefined
      patchData((d) => ({
        ...d,
        repairs: d.repairs.map((r) => {
          if (r.id !== id) return r
          previous = r
          return { ...r, ...patch, ...(patch.status && patch.status !== r.status ? { deliveredAt: deliveredAfter(patch.status) } : {}) }
        }),
      }))
      const { error } = await db.from('repairs').update(fromRepairPatch(patch)).eq('id', id)
      if (error) {
        if (previous) patchData((d) => ({ ...d, repairs: d.repairs.map((r) => (r.id === id ? previous! : r)) }))
        fail(error)
      }
    },
    [db, patchData, fail],
  )

  const setRepairStatus = useCallback((id: string, status: RepairStatus) => updateRepair(id, { status }), [updateRepair])

  const updateCompany = useCallback(
    async (patch: Partial<CompanySettings>) => {
      const { error } = await db.from('companies').update(fromCompany(patch)).eq('id', companyId)
      if (error) return fail(error)
      patchData((d) => ({ ...d, company: { ...d.company, ...patch } }))
    },
    [db, companyId, patchData, fail],
  )

  const addQuote = useCallback(
    async (input: NewQuote) => {
      // El número (P-AAAA-0001) lo asigna la base de datos.
      const { data: row, error } = await db
        .from('quotes')
        .insert({
          company_id: companyId,
          client_id: input.clientId,
          repair_id: input.repairId ?? null,
          description: input.description ?? '',
          vat_rate: input.vatRate ?? data?.company.defaultVat ?? 21,
        })
        .select('*, quote_items(*)')
        .single()
      if (error) return fail(error)
      let quote = toQuote(row)
      if (input.items?.length) {
        const { error: iErr } = await db.rpc('save_quote_items', { p_quote_id: quote.id, p_items: fromQuoteItems(input.items) })
        if (iErr) return fail(iErr)
        quote = { ...quote, items: input.items }
      }
      patchData((d) => ({ ...d, quotes: [quote, ...d.quotes] }))
      return quote
    },
    [db, companyId, data?.company.defaultVat, patchData, fail],
  )

  const updateQuote = useCallback(
    async (id: string, patch: QuotePatch) => {
      let previous: Quote | undefined
      patchData((d) => ({
        ...d,
        quotes: d.quotes.map((q) => {
          if (q.id !== id) return q
          previous = q
          return { ...q, ...patch }
        }),
      }))
      const row = fromQuotePatch(patch)
      const results = await Promise.all([
        Object.keys(row).length ? db.from('quotes').update(row).eq('id', id) : Promise.resolve({ error: null }),
        patch.items ? db.rpc('save_quote_items', { p_quote_id: id, p_items: fromQuoteItems(patch.items) }) : Promise.resolve({ error: null }),
      ])
      const error = results.find((r) => r.error)?.error
      if (error) {
        if (previous) patchData((d) => ({ ...d, quotes: d.quotes.map((q) => (q.id === id ? previous! : q)) }))
        fail(error)
      }
    },
    [db, patchData, fail],
  )

  const deleteQuote = useCallback(
    async (id: string) => {
      const { error } = await db.from('quotes').delete().eq('id', id)
      if (error) return fail(error)
      patchData((d) => ({ ...d, quotes: d.quotes.filter((q) => q.id !== id) }))
    },
    [db, patchData, fail],
  )

  // ---------- Fotos y firma: archivos en el bucket privado "attachments" ----------
  // Ruta: <empresa>/<reparación>/<archivo>. Las políticas de Storage solo dejan
  // tocar archivos cuya primera carpeta sea una empresa del usuario.
  const listAttachments = useCallback(
    async (repairId: string): Promise<Attachment[]> => {
      const { data: rows, error } = await db.from('repair_attachments').select('*').eq('repair_id', repairId).order('created_at')
      if (error) return fail(error)
      if (!rows?.length) return []
      const { data: signed, error: sErr } = await db.storage.from('attachments').createSignedUrls(rows.map((r) => r.storage_path), 60 * 60)
      if (sErr) return fail(sErr)
      const urlByPath = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]))
      return rows.map((r) => ({
        id: r.id,
        repairId: r.repair_id,
        fileName: r.file_name,
        mimeType: r.mime_type ?? undefined,
        storagePath: r.storage_path,
        url: urlByPath.get(r.storage_path) ?? '',
        createdAt: r.created_at,
      }))
    },
    [db, fail],
  )

  const addAttachment = useCallback(
    async (repairId: string, file: Blob, fileName: string): Promise<Attachment> => {
      const ext = fileName.includes('.') ? fileName.split('.').pop()!.toLowerCase() : 'jpg'
      const path = `${companyId}/${repairId}/${crypto.randomUUID()}.${ext}`
      const { error: upErr } = await db.storage.from('attachments').upload(path, file, { contentType: file.type || undefined, upsert: false })
      if (upErr) return fail(upErr)
      const { data: row, error } = await db
        .from('repair_attachments')
        .insert({ company_id: companyId, repair_id: repairId, storage_path: path, file_name: fileName, mime_type: file.type || null })
        .select()
        .single()
      if (error) {
        await db.storage.from('attachments').remove([path])
        return fail(error)
      }
      const { data: signed } = await db.storage.from('attachments').createSignedUrl(path, 60 * 60)
      return { id: row.id, repairId, fileName, mimeType: file.type, storagePath: path, url: signed?.signedUrl ?? URL.createObjectURL(file), createdAt: row.created_at }
    },
    [db, companyId, fail],
  )

  const deleteAttachment = useCallback(
    async (att: Attachment) => {
      const { error } = await db.from('repair_attachments').delete().eq('id', att.id)
      if (error) return fail(error)
      if (att.storagePath) await db.storage.from('attachments').remove([att.storagePath])
    },
    [db, fail],
  )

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
      const total = batch.clients.length + batch.appliances.length + batch.repairs.length
      const steps = [
        ['clients', batch.clients.map((c) => ({ id: c.id, ...fromClient(c, companyId) }))],
        ['appliances', batch.appliances.map((a) => ({ id: a.id, ...fromAppliance(a, companyId) }))],
        ['repairs', batch.repairs.map((r) => ({ id: r.id, company_id: companyId, created_at: r.createdAt, ...fromRepairPatch(r), diagnosis: r.diagnosis ?? null, work_done: r.workDone ?? null, parts: r.parts ?? null, internal_notes: r.internalNotes ?? null }))],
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
    [db, companyId, removeBatch, fetchAll, fail],
  )

  const undoImport = useCallback(
    async (batch: ImportBatch) => {
      try {
        await removeBatch(batch)
      } catch (e) {
        await fetchAll()
        return fail(e)
      }
      await fetchAll()
    },
    [removeBatch, fetchAll, fail],
  )

  const signOut = useCallback(async () => {
    clearUnsaved()
    await db.auth.signOut()
  }, [db])

  const api = useMemo<DataApi | null>(
    () =>
      data && {
        mode: 'cloud',
        hasAgenda: data.hasAgenda,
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
    [data, addClient, updateClient, deleteClient, addAppliance, updateAppliance, deleteAppliance, addRepair, updateRepair, setRepairStatus, deleteRepair, updateCompany, addQuote, updateQuote, deleteQuote, listAttachments, addAttachment, deleteAttachment, importBatch, undoImport, session.user.email, signOut],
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
