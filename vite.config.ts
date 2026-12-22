import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

// Piezas opcionales de jsPDF que Bolty no usa: no hace falta guardarlas en el móvil
const UNUSED = /^(html2canvas|purify|index\.es)/

/** Rellena sw.js con la lista de archivos de esta versión, para poder abrir la app sin red. */
function precache(): Plugin {
  let out = 'dist'
  return {
    name: 'bolty-precache',
    apply: 'build',
    configResolved(c) {
      out = join(c.root, c.build.outDir)
      if (c.build.outDir.startsWith('/')) out = c.build.outDir
    },
    closeBundle() {
      const files = readdirSync(join(out, 'assets')).filter((f) => !UNUSED.test(f)).sort()
      const html = readFileSync(join(out, 'index.html'), 'utf8')
      const sw = join(out, 'sw.js')
      const version = createHash('sha256').update(html + files.join()).digest('hex').slice(0, 12)
      writeFileSync(sw, readFileSync(sw, 'utf8').replace('__VERSION__', version).replace('/*__FILES__*/', files.map((f) => `'/assets/${f}'`).join(', ')))
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), precache()],
})
