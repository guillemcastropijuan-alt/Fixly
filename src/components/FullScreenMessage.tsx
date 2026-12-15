import { Button } from './ui'

interface Action {
  label: string
  onClick: () => void
}

/** Pantalla completa para estados de carga, error, etc. */
export function FullScreenMessage({ title, text, loading, action, secondary }: { title: string; text?: string; loading?: boolean; action?: Action; secondary?: Action }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      {loading ? (
        <div className="mb-4 size-10 animate-spin rounded-full border-4 border-slate-200 border-t-brand" aria-hidden="true" />
      ) : (
        <img src="/icons/icon.svg" alt="" className="mb-4 size-14 rounded-2xl" />
      )}
      <p className="text-lg font-semibold">{title}</p>
      {text && <p className="mt-1 max-w-sm text-slate-600">{text}</p>}
      {action && (
        <Button className="mt-6 w-full max-w-xs" onClick={action.onClick}>
          {action.label}
        </Button>
      )}
      {secondary && (
        <Button variant="ghost" className="mt-2 w-full max-w-xs" onClick={secondary.onClick}>
          {secondary.label}
        </Button>
      )}
    </div>
  )
}
