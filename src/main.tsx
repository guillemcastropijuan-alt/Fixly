import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Tras publicar una versión nueva, una pestaña abierta puede pedir un trozo de la
// anterior que ya no existe: se recarga una vez para coger la actual.
window.addEventListener('vite:preloadError', () => {
  const last = Number(sessionStorage.getItem('bolty-recarga') ?? 0)
  if (navigator.onLine && Date.now() - last > 60_000) {
    sessionStorage.setItem('bolty-recarga', String(Date.now()))
    location.reload()
  }
})

// Pide al navegador que no borre lo guardado en el móvil por falta de espacio
navigator.storage?.persist?.().catch(() => {})

// Service worker: necesario para que la PWA sea instalable.
// Solo en producción, para no interferir con la recarga en caliente de Vite.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}
