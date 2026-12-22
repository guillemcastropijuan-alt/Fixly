export const DEFAULT_BRAND = '#1d5bd8'

export type Rgb = [number, number, number]

const luminance = (c: Rgb) => {
  const [r, g, b] = c.map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Color de marca en RGB, oscurecido si hace falta para que se lea sobre blanco. */
export function brandRgb(hex?: string): Rgb {
  const h = /^#[0-9a-f]{6}$/i.test(hex ?? '') ? hex! : DEFAULT_BRAND
  let c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb
  while (1.05 / (luminance(c) + 0.05) < 4.5) c = c.map((v) => Math.floor(v * 0.92)) as Rgb
  return c
}
