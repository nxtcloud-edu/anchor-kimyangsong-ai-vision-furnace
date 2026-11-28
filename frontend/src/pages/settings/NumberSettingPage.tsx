import { useState, type ReactNode } from 'react'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { NumberStepper } from '../../components/NumberStepper'
import { useSettings, type DeviceSettings } from '../../api/useSettings'
import './numberSetting.css'

type NumericKey = 'idle_temp_c' | 'night_hold_c' | 'tray_limit_c' | 'temp_offset_c'

type Props = {
  cardTitle: string
  cardDesc: string
  icon: ReactNode
  /** Label above the stepper. */
  label: string
  settingKey: NumericKey
  min: number
  max: number
  step: number
  unit: string
  /** Shown after "설정 범위 …" (e.g. " · 기본값 400°C"). */
  note?: string
  /** With a defaultValue the left button resets the stepper to it (no save). */
  defaultValue?: number
  resetLabel?: string
  /** Saves the stepper value. */
  applyLabel: string
  /** Primary button that saves first, then runs `onClick` (only when the save succeeded). */
  extraAction?: { label: string; onClick: () => Promise<unknown> }
}

/** Left description card + right stepper card shared by 유휴온도 / 나이트모드 / 트레이 / 온도보정. */
export function NumberSettingPage(p: Props) {
  const { data, save, saving } = useSettings()
  const stored = data?.[p.settingKey as keyof DeviceSettings] as number | undefined
  // null = untouched: show the stored value; a number = what the user dialled in.
  const [draft, setValue] = useState<number | null>(null)
  const value = draft ?? stored ?? null
  const shown = value ?? p.defaultValue ?? p.min

  const apply = async (): Promise<boolean> => {
    const ok = await save({ [p.settingKey]: shown })
    if (ok) setValue(null)
    return ok
  }
  const num = (n: number) => String(n).replace('-', '−')
  const range = `설정 범위 ${num(p.min)}–${num(p.max)}${p.unit}${p.note ?? ''}`

  return (
    <Card variant="panel" className="numset">
      <Card className="numset__intro">
        {p.icon}
        <h2 className="numset__title">{p.cardTitle}</h2>
        <p className="numset__desc">{p.cardDesc}</p>
      </Card>
      <Card className="numset__control">
        <p className="numset__label">{p.label}</p>
        <NumberStepper
                    style={{ width: 606 }}
          label={p.label}
          value={shown}
          min={p.min}
          max={p.max}
          step={p.step}
          unit={p.unit}
          onChange={setValue}
        />
        <p className="numset__hint">{range}</p>
        <div className="numset__actions">
          {p.extraAction ? (
            <>
              <Button size="lg" disabled={saving || value === null} onClick={() => void apply()}>
                {p.applyLabel}
              </Button>
              <Button
                size="lg"
                variant="primary"
                disabled={saving || value === null}
                onClick={async () => {
                  if (await apply()) await p.extraAction!.onClick()
                }}
              >
                {p.extraAction.label}
              </Button>
            </>
          ) : (
            <>
              <Button size="lg" onClick={() => setValue(p.defaultValue ?? p.min)}>
                {p.resetLabel ?? '기본값'}
              </Button>
              <Button size="lg" variant="primary" disabled={saving || value === null} onClick={() => void apply()}>
                {p.applyLabel}
              </Button>
            </>
          )}
        </div>
      </Card>
    </Card>
  )
}
