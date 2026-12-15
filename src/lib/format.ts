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
  const q = normalize(query.trim())
  if (!q) return true
  return fields.some((f) => f && normalize(f).includes(q))
}

export function uid() {
  return crypto.randomUUID()
}
