// Lectura de archivos Excel (.xlsx) y CSV a una tabla sencilla.

export type Cell = string | number | boolean | Date | null
export interface SheetData {
  name: string
  rows: Cell[][]
  /** Número de fila original de cada una (las vacías se quitan). */
  numbers: number[]
}

const MAX_BYTES = 15 * 1024 * 1024

export async function readTableFile(file: File): Promise<SheetData[]> {
  if (file.size > MAX_BYTES) throw new Error('El archivo es demasiado grande (máximo 15 MB).')
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer())
  const isZip = head[0] === 0x50 && head[1] === 0x4b
  const isOldXls = head[0] === 0xd0 && head[1] === 0xcf
  if (isOldXls) throw new Error('Es un Excel antiguo (.xls) o protegido con contraseña. Ábrelo y guárdalo como «Libro de Excel (.xlsx)» o CSV.')

  let sheets: Omit<SheetData, 'numbers'>[]
  if (isZip) {
    try {
      const { default: readExcelFile } = await import('read-excel-file/browser')
      sheets = (await readExcelFile(file)).map((s) => ({ name: s.sheet, rows: s.data as Cell[][] }))
    } catch {
      throw new Error('No se ha podido leer el Excel. Prueba a guardarlo otra vez como .xlsx o CSV.')
    }
  } else if (/\.(csv|txt|tsv)$/i.test(file.name) || file.type.startsWith('text/')) {
    sheets = [{ name: file.name, rows: parseCsv(decodeText(await file.arrayBuffer())) }]
  } else {
    throw new Error('Formato no compatible. Usa un archivo Excel (.xlsx) o CSV.')
  }

  const result = sheets
    .map((s) => {
      const kept = s.rows.map((r, i) => ({ r, n: i + 1 })).filter(({ r }) => r.some((c) => c !== null && String(c).trim() !== ''))
      return { name: s.name, rows: kept.map((k) => k.r), numbers: kept.map((k) => k.n) }
    })
    .filter((s) => s.rows.length > 1)
  if (!result.length) throw new Error('El archivo está vacío o solo tiene los títulos de las columnas.')
  return result
}

/** UTF-8 si es válido; si no, la codificación de Windows que usan muchos programas españoles. */
export function decodeText(buf: ArrayBuffer): string {
  const b = new Uint8Array(buf)
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(buf)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buf)
  } catch {
    return new TextDecoder('windows-1252').decode(buf)
  }
}

export function parseCsv(text: string): string[][] {
  let src = text.replace(/^\uFEFF/, '')
  let delimiter = ''
  const sep = src.match(/^sep=(.)\r?\n/i) // línea que añade Excel
  if (sep) {
    delimiter = sep[1]
    src = src.slice(sep[0].length)
  }
  if (!delimiter) delimiter = detectDelimiter(src)

  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"'
        i++
      } else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"' && cell === '') quoted = true
    else if (ch === delimiter) {
      row.push(cell)
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += ch
  }
  if (cell !== '' || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return rows
}

function detectDelimiter(src: string) {
  // Se cuenta en la primera línea, sin lo que va entre comillas
  const first = src.replace(/"(?:[^"]|"")*"/g, '').split(/\r?\n/).find((l) => l.trim()) ?? ''
  const best = [';', ',', '\t', '|'].map((d) => ({ d, n: first.split(d).length - 1 })).sort((a, b) => b.n - a.n)[0]
  return best.n > 0 ? best.d : ';'
}
