import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react'
import { Link, useNavigate, type NavigateFunction } from 'react-router-dom'
import { Icon, type IconName } from './Icon'

// Piezas de interfaz reutilizables. Todo pensado para el pulgar:
// zonas táctiles de al menos 44-48 px y acciones principales abajo.

/** Vuelve atrás; si se ha entrado directamente por un enlace, va al inicio. */
export function goBack(navigate: NavigateFunction) {
  if ((window.history.state as { idx?: number } | null)?.idx) navigate(-1)
  else navigate('/', { replace: true })
}

/** Enlace pequeño junto al título de una sección, con zona táctil cómoda. */
export const sectionLink = '-my-3 -mr-1 inline-flex min-h-11 items-center px-2 text-sm font-medium text-brand'

export function PageHeader({ title, subtitle, back, action }: { title: string; subtitle?: string; back?: boolean; action?: ReactNode }) {
  const navigate = useNavigate()
  return (
    <header className="sticky top-0 z-20 bg-canvas/90 backdrop-blur pt-[env(safe-area-inset-top)]">
      <div className="flex items-center gap-2 px-4 pt-3 pb-2 md:px-0">
        {back && (
          <button
            onClick={() => goBack(navigate)}
            className="-ml-2 grid size-11 place-items-center rounded-full text-slate-700 active:bg-slate-200"
            aria-label="Volver"
          >
            <Icon name="back" className="size-6" />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className={`truncate font-bold tracking-tight text-slate-900 ${back ? 'text-xl' : 'text-[1.75rem] leading-tight'}`}>{title}</h1>
          {subtitle && <p className="truncate text-sm text-slate-500">{subtitle}</p>}
        </div>
        {action}
      </div>
    </header>
  )
}

/** Botón de icono para la cabecera (p. ej. editar). */
export function HeaderLink({ to, icon, label }: { to: string; icon: IconName; label: string }) {
  return (
    <Link to={to} className="grid size-11 shrink-0 place-items-center rounded-full text-brand active:bg-blue-50" aria-label={label} title={label}>
      <Icon name={icon} className="size-5" />
    </Link>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl bg-white ring-1 ring-slate-200/80 ${className}`}>{children}</div>
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-6">
      <div className="mb-2 flex items-baseline justify-between px-1">
        <h2 className="text-[0.8rem] font-semibold uppercase tracking-wide text-slate-500">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

/** Fila de lista con enlace: título, detalle y contenido a la derecha. */
export function ListRow({ to, title, detail, right, leading }: { to: string; title: ReactNode; detail?: ReactNode; right?: ReactNode; leading?: ReactNode }) {
  return (
    <Link to={to} className="flex min-h-16 items-center gap-3 px-4 py-3 active:bg-slate-50">
      {leading}
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium text-slate-900">{title}</div>
        {detail && <div className="truncate text-sm text-slate-500">{detail}</div>}
      </div>
      {right}
      <Icon name="chevronRight" className="size-5 shrink-0 text-slate-300" />
    </Link>
  )
}

export function List({ children }: { children: ReactNode }) {
  return <Card className="divide-y divide-slate-100 overflow-hidden">{children}</Card>
}

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="relative block">
      <Icon name="search" className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-slate-400" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-12 w-full rounded-xl bg-white pr-4 pl-11 text-base ring-1 ring-slate-200 outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-brand"
      />
    </label>
  )
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost'
const variants: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-white active:bg-brand-dark shadow-sm',
  secondary: 'bg-white text-slate-900 ring-1 ring-slate-200 active:bg-slate-50',
  ghost: 'text-brand active:bg-blue-50',
}

export function Button({ variant = 'primary', icon, children, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; icon?: IconName }) {
  return (
    <button
      {...props}
      className={`inline-flex h-12 items-center justify-center gap-2 rounded-xl px-5 text-base font-semibold transition-colors disabled:opacity-40 ${variants[variant]} ${className}`}
    >
      {icon && <Icon name={icon} className="size-5" />}
      {children}
    </button>
  )
}

export function LinkButton({ to, icon, children, variant = 'primary', className = '' }: { to: string; icon?: IconName; children: ReactNode; variant?: ButtonVariant; className?: string }) {
  return (
    <Link to={to} className={`inline-flex h-12 items-center justify-center gap-2 rounded-xl px-5 text-base font-semibold ${variants[variant]} ${className}`}>
      {icon && <Icon name={icon} className="size-5" />}
      {children}
    </Link>
  )
}

/** Botón flotante para la acción principal, a la altura del pulgar. */
export function Fab({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      className="fixed right-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-30 inline-flex h-14 items-center gap-2 rounded-full bg-brand pr-6 pl-5 font-semibold text-white shadow-lg shadow-blue-900/20 active:bg-brand-dark md:bottom-8"
    >
      <Icon name="plus" className="size-6" />
      {label}
    </Link>
  )
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
        {hint && <span className="font-normal text-slate-500"> · {hint}</span>}
      </span>
      {children}
    </label>
  )
}

const inputClass =
  'w-full rounded-xl bg-white px-4 text-base ring-1 ring-slate-200 outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-brand'

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`h-12 ${inputClass} ${props.className ?? ''}`} />
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...props} className={`py-3 ${inputClass} ${props.className ?? ''}`} />
}

export function EmptyState({ icon, title, text }: { icon: IconName; title: string; text?: string }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-3 grid size-14 place-items-center rounded-2xl bg-slate-100 text-slate-400">
        <Icon name={icon} className="size-7" />
      </div>
      <p className="font-semibold text-slate-700">{title}</p>
      {text && <p className="mt-1 text-sm text-slate-500">{text}</p>}
    </div>
  )
}

/** Fila de datos clave/valor dentro de una ficha. */
export function InfoRow({ icon, label, children }: { icon?: IconName; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 px-4 py-3">
      {icon && <Icon name={icon} className="mt-0.5 size-5 shrink-0 text-slate-400" />}
      <div className="min-w-0 flex-1">
        <div className="text-xs font-medium text-slate-500">{label}</div>
        <div className="text-slate-900 [overflow-wrap:anywhere]">{children}</div>
      </div>
    </div>
  )
}

/** Panel inferior (bottom sheet) para elegir opciones con una mano. */
export function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button className="absolute inset-0 bg-slate-900/40" onClick={onClose} aria-label="Cerrar" />
      <div className="relative w-full max-w-lg rounded-t-3xl bg-white pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-xl md:rounded-3xl md:pb-4">
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-slate-200 md:hidden" />
        <div className="flex items-center justify-between px-5 pt-3 pb-2">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} className="grid size-10 place-items-center rounded-full text-slate-500 active:bg-slate-100" aria-label="Cerrar">
            <Icon name="x" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
