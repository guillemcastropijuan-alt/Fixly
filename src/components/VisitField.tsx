import { useEffect, useRef } from 'react'
import type { Repair } from '../types'
import { formatVisit, toLocalInput } from '../lib/visits'
import { Icon } from './Icon'

/** Día y hora de la visita. */
export function VisitField({ repair, onChange }: { repair: Repair; onChange: (iso: string) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const timer = useRef(0)
  const value = repair.visitAt ? toLocalInput(repair.visitAt) : ''
  useEffect(() => {
    if (input.current && document.activeElement !== input.current) input.current.value = value
  }, [value])
  const commit = () => {
    clearTimeout(timer.current)
    const v = input.current?.value ?? ''
    // El año a medio escribir («0002») no cuenta
    if (v && v !== value && v >= '2020') onChange(new Date(v).toISOString())
  }

  return (
    <div className="flex min-h-16 items-center gap-3 px-4 py-3">
      <label className="relative flex min-w-0 flex-1 items-center gap-3">
        <Icon name="calendar" className="size-5 shrink-0 text-brand" />
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-medium text-slate-500">Visita</span>
          <span className={`block truncate font-medium ${repair.visitAt ? '' : 'text-brand'}`}>{repair.visitAt ? formatVisit(repair.visitAt) : 'Poner día y hora'}</span>
        </span>
        <input
          ref={input}
          type="datetime-local"
          aria-label="Día y hora de la visita"
          defaultValue={value}
          onClick={(e) => {
            try {
              e.currentTarget.showPicker()
            } catch {
              /* el navegador abre el suyo */
            }
          }}
          onChange={() => {
            // Se espera un poco: en el móvil llega un cambio por cada giro de la rueda
            clearTimeout(timer.current)
            timer.current = window.setTimeout(commit, 700)
          }}
          onBlur={commit}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </label>
      {repair.visitAt && (
        <button onClick={() => { if (input.current) input.current.value = ''; onChange('') }} className="grid size-11 shrink-0 place-items-center rounded-full text-slate-400 active:bg-slate-100" aria-label="Quitar la visita">
          <Icon name="x" className="size-5" />
        </button>
      )}
    </div>
  )
}
