import { useState } from 'react'

type Props = { label: string; value: number; disabled?: boolean; onChange: (v: number) => void }

/**
 * Numeric text input that keeps what the user types ("0.", "") while reporting the parsed number
 * (NaN when empty or not a number). Remount it (key) to show a new value from outside.
 */
export function NumField({ label, value, disabled = false, onChange }: Props) {
  const [text, setText] = useState(String(value))
  return (
    <input
      className="sedit-input sedit-input--num"
      type="text"
      inputMode="decimal"
      aria-label={label}
      disabled={disabled}
      value={disabled ? String(value) : text}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => {
        setText(e.target.value)
        onChange(e.target.value.trim() === '' ? Number.NaN : Number(e.target.value))
      }}
    />
  )
}
