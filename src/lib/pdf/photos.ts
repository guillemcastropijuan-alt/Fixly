import type { Attachment } from '../../types'

export interface PdfPhoto {
  data: string
  width: number
  height: number
}

/** Prepara las fotos para el PDF: JPEG de 1000 px como mucho, para que pese poco. */
export async function loadPdfPhotos(items: Attachment[]): Promise<PdfPhoto[]> {
  const photos = await Promise.all(
    items.map(async (a) => {
      const blob = await fetch(a.url).then((r) => {
        if (!r.ok) throw new Error('foto')
        return r.blob()
      })
      const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' })
      const scale = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(bitmap.width * scale))
      canvas.height = Math.max(1, Math.round(bitmap.height * scale))
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      bitmap.close()
      return { data: canvas.toDataURL('image/jpeg', 0.75), width: canvas.width, height: canvas.height }
    }),
  )
  return photos
}
