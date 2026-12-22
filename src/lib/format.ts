const euro = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' })
const shortDate = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' })
const longDate = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })

export const formatMoney = (n: number) => euro.format(n)
export const formatShortDate = (iso: string) => shortDate.format(new Date(iso))
export const formatDate = (iso: string) => longDate.format(new Date(iso))

/** Normaliza texto para buscar sin tildes ni mayúsculas. */
export function normalize(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

export function matches(query: string, ...fields: (string | undefined)[]) {
  const words = normalize(query).split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const text = normalize(fields.filter(Boolean).join(' '))
  // Todas las palabras, en cualquier orden: «puig marta» encuentra a «Marta Puig»
  if (words.every((w) => text.includes(w))) return true
  // Teléfonos escritos con o sin espacios, puntos o +34
  if (!/^[\d\s+().-]+$/.test(query)) return false
  const digits = query.replace(/\D/g, '').replace(/^(?:00)?34(?=\d{9}$)/, '')
  return digits.length >= 3 && fields.some((f) => f && f.replace(/\D/g, '').includes(digits))
}

export function uid() {
  return crypto.randomUUID()
}

/** Lo que se ve mientras una reparación creada sin conexión no tiene su número. */
export const NO_REFERENCE = 'Sin número'
export const numberLabel = (reference: string) => (reference === NO_REFERENCE ? 'Nº pendiente' : `Nº ${reference}`)
