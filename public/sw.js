// Service worker: hace la app instalable y permite abrirla sin conexión.
// - Al instalarse guarda todas las piezas de la app (la lista la rellena vite.config.ts).
// - Navegación: red primero, y la copia guardada si no hay red o tarda demasiado.
// - Peticiones a Supabase u otros dominios: nunca se guardan aquí.

const VERSION = '__VERSION__'
const FILES = [/*__FILES__*/]
const CACHE = `bolty-${VERSION}`

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(['/', '/manifest.webmanifest', '/icons/icon.svg', '/icons/icon-192.png', ...FILES]))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin) return

  if (req.mode === 'navigate') {
    event.respondWith(
      Promise.race([fetch(req), new Promise((_, reject) => setTimeout(() => reject(new Error('lento')), 5000))]).catch(async () => (await caches.match('/')) ?? fetch(req)),
    )
    return
  }

  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(caches.match(req).then((hit) => hit ?? fetch(req)))
  }
})
