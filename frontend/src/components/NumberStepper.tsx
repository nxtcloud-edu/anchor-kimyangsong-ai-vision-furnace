import { useState, type CSSProperties } from 'react'
import './NumberStepper.css'

type Props = {
  value: number
  min: number
  max: number
  step: number
  unit?: string
  onChange: (next: number) => void
  label?: string
  style?: CSSProperties
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
/** Avoid float drift such as 0.1 + 0.2. */
const tidy = (v: number) => Math.round(v * 1e6) / 1e6

/** −/+ buttons around a directly editable value; every change is clamped to [min, max]. */
export function NumberStepper({ value, min, max, step, unit, onChange, label, style }: Props) {
  // null = not editing: show the controlled value; a string = what the user is typing.
  const [draft, setDraft] = useState<string | null>(null)

  const emit = (next: number) => {
    const v = tidy(clamp(next, min, max))
    setDraft(null)
    if (v !== value) onChange(v)
  }

  const commit = () => {
    if (draft === null) return
    const n = Number(draft.trim())
    if (draft.trim() === '' || Number.isNaN(n)) setDraft(null)
    else emit(n)
  }

  return (
    <div className="stepper" style={style}>
      <button
        type="button"
        className="stepper__btn"
        aria-label="−"
        onClick={() => emit(value - step)}
      >
        –
      </button>
      <input
        className="stepper__input"
        type="text"
        inputMode="decimal"
        aria-label={label}
        value={draft ?? String(value)}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit()
        }}
      />
      <button
        type="button"
        className="stepper__btn"
        aria-label="+"
        onClick={() => emit(value + step)}
      >
        +
      </button>
      {unit && <span className="stepper__unit">{unit}</span>}
    </div>
  )
}
