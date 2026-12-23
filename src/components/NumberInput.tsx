import { useState } from 'react'
import { TextInput } from './ui'

const show = (n: number) => (n ? String(n).replace('.', ',') : '')

/**
 * Número con decimales. Admite coma o punto, y se puede dejar vacío mientras se
 * escribe: así no queda un 0 delante ni hay que borrarlo antes de empezar.
 */
export function NumberInput({ value, onChange, onBlur, empty = 0, max, ...rest }: {
  value: number
  onChange: (n: number) => void
  onBlur?: () => void
  /** Valor si se deja vacío al salir. */
  empty?: number
  max?: number
  className?: string
  'aria-label'?: string
}) {
  const [text, setText] = useState<string | null>(null)
  return (
    <TextInput
      {...rest}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      placeholder="0"
      value={text ?? show(value)}
      onFocus={(e) => {
        setText(show(value))
        e.target.select()
      }}
      onChange={(e) => {
        const t = e.target.value.replace(/[^\d.,]/g, '').replace(/\./g, ',').replace(/^([^,]*,[^,]{0,2}).*$/, '$1')
        const n = Number(t.replace(',', '.')) || 0
        if (max !== undefined && n > max) return
        setText(t)
        onChange(n)
      }}
      onBlur={() => {
        if (!value && empty) onChange(empty)
        setText(null)
        onBlur?.()
      }}
    />
  )
}
