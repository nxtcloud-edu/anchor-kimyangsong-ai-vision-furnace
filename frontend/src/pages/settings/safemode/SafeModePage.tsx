import { useState } from 'react'
import { Button } from '../../../components/Button'
import { Card } from '../../../components/Card'
import { NumberStepper } from '../../../components/NumberStepper'
import { useSettings } from '../../../api/useSettings'
import { CrescentIcon, IconBadge } from '../numberIcons'
import '../numberSetting.css'
import './SafeModePage.css'

const PRESETS = [30, 60, 90, 120]

/** 세이프모드 (ref 011): enable toggle, wait-time chips or a custom 5–720 min stepper, 저장. */
export function SafeModePage() {
  const { data, save, saving } = useSettings()
  const stored = data?.safe_mode
  // null fields = untouched: fall back to the stored value.
  const [draft, setDraft] = useState<{ enabled?: boolean; waitMin?: number; custom?: boolean }>({})
  const enabled = draft.enabled ?? stored?.enabled ?? false
  const waitMin = draft.waitMin ?? stored?.wait_min ?? 30
  const custom = draft.custom ?? (stored ? !PRESETS.includes(stored.wait_min) : false)
  const ready = stored !== undefined
  const setEnabled = (v: boolean) => setDraft((d) => ({ ...d, enabled: v }))
  const setWaitMin = (v: number) => setDraft((d) => ({ ...d, waitMin: v }))
  const setCustom = (v: boolean) => setDraft((d) => ({ ...d, custom: v }))

  return (
    <Card variant="panel" className="numset safemode">
      <Card className="numset__intro">
        <IconBadge tone="green">
          <CrescentIcon />
        </IconBadge>
        <h2 className="numset__title">무동작 대기 후 세이프모드</h2>
        <p className="numset__desc">
          스케줄이 없고 설정한 시간 동안 아무 조작이 없으면 머플을 아래 리미트까지 내리고 대기합니다. 화면을 만지거나 작업을 시작하면 세이프모드가 풀리며, 머플은 자동으로 올리지 않습니다.
        </p>
        <p className="numset__desc">{enabled ? '세이프모드를 사용합니다.' : '세이프모드를 사용하지 않습니다.'}</p>
      </Card>
      <Card className="numset__control">
        <p className="numset__label">세이프모드 사용</p>
        <div className="safemode__seg">
          <Button variant={enabled ? 'secondary' : 'primary'} aria-pressed={!enabled} onClick={() => setEnabled(false)}>
            사용 안 함
          </Button>
          <Button variant={enabled ? 'primary' : 'secondary'} aria-pressed={enabled} onClick={() => setEnabled(true)}>
            사용
          </Button>
        </div>
        <p className="numset__label">대기 시간</p>
        <div className="safemode__chips">
          {PRESETS.map((m) => {
            const on = !custom && waitMin === m
            return (
              <Button
                key={m}
                variant={on ? 'primary' : 'secondary'}
                aria-pressed={on}
                onClick={() => {
                  setCustom(false)
                  setWaitMin(m)
                }}
              >
                {m}분
              </Button>
            )
          })}
          <Button variant={custom ? 'primary' : 'secondary'} aria-pressed={custom} onClick={() => setCustom(true)}>
            직접 입력
          </Button>
        </div>
        <div className={custom ? 'safemode__step' : 'safemode__step safemode__step--dim'} inert={!custom}>
          <NumberStepper style={{ width: 598 }} label="대기 시간(분)" value={waitMin} min={5} max={720} step={5} unit="분" onChange={setWaitMin} />
        </div>
        <p className="numset__hint">설정 범위 5–720분</p>
        <div className="numset__actions">
          <Button
            size="lg"
            variant="primary"
            disabled={saving || !ready}
            onClick={() => void save({ safe_mode: { enabled, wait_min: waitMin } })}
          >
            저장
          </Button>
        </div>
      </Card>
    </Card>
  )
}
