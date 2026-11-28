import { useState } from 'react'
import type { Stage } from '../../api/types'
import { Button } from '../../components/Button'
import { validateStage } from '../../domain/stages'
import './StageForm.css'

export type StageField = 'target' | 'rate' | 'hold'

type Props = {
  title: string
  stage: Stage
  /** Field to focus when the form opens (the chip that was tapped). */
  focus?: StageField
  onApply: (stage: Stage) => void
  onCancel: () => void
}

const hasRate = (s: Stage) => s.kind === 'heat' || s.kind === 'cool'
const num = (v: string) => (v.trim() === '' ? Number.NaN : Number(v))

/** Popover form for one stage (target / rate / hold). 적용 stays disabled while the values are invalid. */
export function StageForm({ title, stage, focus = 'target', onApply, onCancel }: Props) {
  const [target, setTarget] = useState(String(stage.target_c))
  const [rate, setRate] = useState(stage.rate_c_per_min == null ? '' : String(stage.rate_c_per_min))
  const [hold, setHold] = useState(String(stage.hold_min))

  const rateOn = hasRate(stage)
  const draft: Stage = {
    ...stage,
    target_c: num(target),
    rate_c_per_min: rateOn ? (rate.trim() === '' ? null : Number(rate)) : stage.rate_c_per_min,
    hold_min: num(hold),
  }
  const error = validateStage(draft)

  const field = (key: StageField, label: string, unit: string, value: string, set: (v: string) => void, disabled = false) => (
    <label className={`stage-form__field${disabled ? ' stage-form__field--off' : ''}`}>
      <span className="stage-form__label">{label}</span>
      <span className="stage-form__row">
        <input
          className="stage-form__input"
          type="text"
          inputMode="decimal"
          aria-label={label}
          value={disabled ? '–' : value}
          disabled={disabled}
          autoFocus={focus === key && !disabled}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => set(e.target.value)}
        />
        <span className="stage-form__unit">{unit}</span>
      </span>
    </label>
  )

  return (
    <form
      className="stage-form"
      aria-label={title}
      onSubmit={(e) => {
        e.preventDefault()
        if (!error) onApply(draft)
      }}
    >
      <div className="stage-form__title">{title}</div>
      {field('target', '목표 온도', '°C', target, setTarget)}
      {field('rate', '속도', '°C/분', rate, setRate, !rateOn)}
      {field('hold', '유지 시간', '분', hold, setHold)}
      <p className="stage-form__error" role={error ? 'alert' : undefined}>
        {error ?? ''}
      </p>
      <div className="stage-form__actions">
        <Button onClick={onCancel}>취소</Button>
        <Button type="submit" variant="primary" disabled={error !== null}>
          적용
        </Button>
      </div>
    </form>
  )
}
