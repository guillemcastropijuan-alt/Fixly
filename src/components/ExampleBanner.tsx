import { exitExample, isExample } from '../lib/example'

export function ExampleBanner() {
  if (!isExample) return null
  return (
    <div className="flex items-center gap-1 bg-blue-50 px-4 pt-[env(safe-area-inset-top)] text-sm text-blue-900">
      <span className="min-w-0 flex-1 font-medium">Datos de ejemplo</span>
      <button onClick={() => exitExample()} className="h-11 px-3 font-semibold">Salir</button>
      <button onClick={() => exitExample(true)} className="h-11 px-1 font-semibold text-brand">Crear cuenta</button>
    </div>
  )
}
