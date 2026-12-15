import { useState } from 'react'
import type { RepairStatus } from '../types'
import { STATUSES, STATUS_LABEL, STATUS_STYLE } from '../lib/status'
import { Icon } from './Icon'
import { Sheet } from './ui'

export function StatusBadge({ status }: { status: RepairStatus }) {
  const s = STATUS_STYLE[status]
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${s.badge}`}>
      <span className={`size-1.5 rounded-full ${s.dot}`} />
      {STATUS_LABEL[status]}
    </span>
  )
}

/** Estado actual + botón para avanzar al siguiente + panel con todos los estados. */
export function StatusControl({ status, onChange }: { status: RepairStatus; onChange: (s: RepairStatus) => void }) {
  const [open, setOpen] = useState(false)
  const idx = STATUSES.indexOf(status)
  const next = STATUSES[idx + 1]

  return (
    <>
      <div className="flex items-center gap-2">
        <button
          onClick={() => setOpen(true)}
          className="flex h-12 flex-1 items-center justify-between gap-2 rounded-xl bg-white px-3 ring-1 ring-slate-200 active:bg-slate-50"
        >
          <StatusBadge status={status} />
          <span className="flex items-center gap-1 text-sm text-slate-500">
            Cambiar <Icon name="chevronDown" className="size-4" />
          </span>
        </button>
        {next && (
          <button
            onClick={() => onChange(next)}
            className="h-12 shrink-0 rounded-xl bg-brand px-4 text-sm font-semibold text-white active:bg-brand-dark"
          >
            → {STATUS_LABEL[next]}
          </button>
        )}
      </div>

      <Sheet open={open} title="Estado de la reparación" onClose={() => setOpen(false)}>
        <ul className="px-3">
          {STATUSES.map((s) => (
            <li key={s}>
              <button
                onClick={() => {
                  onChange(s)
                  setOpen(false)
                }}
                className="flex h-14 w-full items-center justify-between rounded-xl px-3 active:bg-slate-50"
              >
                <span className="flex items-center gap-3 text-base font-medium">
                  <span className={`size-3 rounded-full ${STATUS_STYLE[s].dot}`} />
                  {STATUS_LABEL[s]}
                </span>
                {s === status && <Icon name="check" className="size-5 text-brand" />}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  )
}
