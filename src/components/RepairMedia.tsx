import { useRef, useState } from 'react'
import { SIGNATURE_FILE, type Attachment } from '../types'
import { useData } from '../data/api'
import type { useAttachments } from '../hooks/useAttachments'
import { useOnline } from '../hooks/useOnline'
import { compressImage } from '../lib/image'
import { Icon } from './Icon'
import { SignaturePad } from './SignaturePad'
import { Card, Section, Sheet } from './ui'

export function RepairMedia({ repairId, attachments }: { repairId: string; attachments: ReturnType<typeof useAttachments> }) {
  const { addAttachment, deleteAttachment } = useData()
  const { items, setItems } = attachments
  const photos = (items ?? []).filter((a) => a.fileName !== SIGNATURE_FILE)
  const signature = (items ?? []).filter((a) => a.fileName === SIGNATURE_FILE).at(-1)

  const online = useOnline()
  const [uploading, setUploading] = useState(0)
  const [viewing, setViewing] = useState<Attachment | null>(null)
  const [signing, setSigning] = useState(false)
  const [savingSig, setSavingSig] = useState(false)
  const cameraInput = useRef<HTMLInputElement>(null)
  const galleryInput = useRef<HTMLInputElement>(null)

  async function upload(files: FileList | null) {
    if (!files?.length) return
    const list = [...files].filter((f) => f.type.startsWith('image/') || f.type === 'application/pdf')
    setUploading((n) => n + list.length)
    for (const f of list) {
      try {
        const blob = f.type.startsWith('image/') ? await compressImage(f) : f
        const name = blob === f ? f.name : f.name.replace(/\.[^.]+$/, '') + '.jpg'
        const att = await addAttachment(repairId, blob, name || 'foto.jpg')
        setItems((prev) => [...(prev ?? []), att])
      } catch {
        /* el aviso de error ya se muestra */
      } finally {
        setUploading((n) => n - 1)
      }
    }
  }

  async function remove(att: Attachment) {
    if (!confirm('¿Borrar esta foto?')) return
    try {
      await deleteAttachment(att)
      setItems((prev) => (prev ?? []).filter((a) => a.id !== att.id))
      setViewing(null)
    } catch {
      /* aviso ya mostrado */
    }
  }

  async function saveSignature(png: Blob) {
    setSavingSig(true)
    try {
      const att = await addAttachment(repairId, png, SIGNATURE_FILE)
      // Solo una firma por reparación: se quita la anterior
      if (signature) await deleteAttachment(signature).catch(() => {})
      setItems((prev) => [...(prev ?? []).filter((a) => a.fileName !== SIGNATURE_FILE), att])
      setSigning(false)
    } catch {
      /* aviso ya mostrado */
    } finally {
      setSavingSig(false)
    }
  }

  return (
    <>
      <Section title={`Fotos${items ? ` (${photos.length})` : ''}`}>
        <Card className="p-3">
          {photos.length > 0 || uploading > 0 ? (
            <div className="mb-3 grid grid-cols-3 gap-2">
              {photos.map((p) => (
                <button key={p.id} onClick={() => setViewing(p)} className="aspect-square overflow-hidden rounded-xl bg-slate-100">
                  {p.mimeType === 'application/pdf' ? (
                    <span className="grid size-full place-items-center text-xs font-semibold text-slate-500">PDF</span>
                  ) : (
                    <img src={p.url} alt="" loading="lazy" className="size-full object-cover" />
                  )}
                </button>
              ))}
              {Array.from({ length: uploading }).map((_, i) => (
                <div key={`up${i}`} className="grid aspect-square place-items-center rounded-xl bg-slate-100">
                  <div className="size-6 animate-spin rounded-full border-[3px] border-slate-200 border-t-brand" />
                </div>
              ))}
            </div>
          ) : (
            items !== null && <p className="mb-3 px-1 text-sm text-slate-500">La placa del modelo, la pieza rota, el antes y el después…</p>
          )}
          {!online && <p className="mb-3 px-1 text-sm text-slate-500">Sin conexión solo se ven las fotos que aún no se han subido.</p>}
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => cameraInput.current?.click()} className="flex h-12 items-center justify-center gap-2 rounded-xl bg-slate-100 font-semibold active:bg-slate-200">
              <Icon name="camera" className="size-5 text-brand" /> Hacer foto
            </button>
            <button onClick={() => galleryInput.current?.click()} className="flex h-12 items-center justify-center gap-2 rounded-xl bg-slate-100 font-semibold active:bg-slate-200">
              <Icon name="image" className="size-5 text-brand" /> Galería
            </button>
          </div>
          <input ref={cameraInput} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { upload(e.target.files); e.target.value = '' }} />
          <input ref={galleryInput} type="file" accept="image/*,application/pdf" multiple hidden onChange={(e) => { upload(e.target.files); e.target.value = '' }} />
        </Card>
      </Section>

      <Section title="Firma del cliente">
        <Card className="p-3">
          {signature ? (
            <div className="flex items-center gap-3">
              <img src={signature.url} alt="Firma del cliente" className="h-20 w-0 min-w-0 flex-1 rounded-xl bg-slate-50 object-contain p-1" />
              <button onClick={() => setSigning(true)} className="h-11 shrink-0 rounded-xl px-3 text-sm font-semibold text-brand active:bg-blue-50">
                Volver a firmar
              </button>
            </div>
          ) : (
            <button onClick={() => setSigning(true)} disabled={items === null} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-100 font-semibold active:bg-slate-200 disabled:opacity-50">
              <Icon name="pen" className="size-5 text-brand" /> Firmar conformidad
            </button>
          )}
          <p className="mt-2 px-1 text-xs text-slate-500">La firma sale en el parte de trabajo en PDF.</p>
        </Card>
      </Section>

      <Sheet open={signing} title="Firma del cliente" onClose={() => !savingSig && setSigning(false)}>
        {signing && <SignaturePad onSave={saveSignature} onCancel={() => setSigning(false)} saving={savingSig} />}
      </Sheet>

      {viewing && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black/95 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]" role="dialog" aria-modal="true">
          <div className="flex items-center justify-between p-2">
            <button onClick={() => remove(viewing)} className="h-11 rounded-full px-4 text-sm font-semibold text-red-400 active:bg-white/10">
              Borrar
            </button>
            <button onClick={() => setViewing(null)} className="grid size-11 place-items-center rounded-full text-white active:bg-white/10" aria-label="Cerrar">
              <Icon name="x" className="size-6" />
            </button>
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center p-2" onClick={() => setViewing(null)}>
            {viewing.mimeType === 'application/pdf' ? (
              <a href={viewing.url} target="_blank" rel="noreferrer" className="rounded-xl bg-white px-5 py-3 font-semibold" onClick={(e) => e.stopPropagation()}>
                Abrir PDF
              </a>
            ) : (
              <img src={viewing.url} alt="" className="max-h-full max-w-full object-contain" onClick={(e) => e.stopPropagation()} />
            )}
          </div>
        </div>
      )}
    </>
  )
}
