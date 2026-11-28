import { useEffect } from 'react'
import { WarnIcon } from '../components/icons'
import { useLive } from '../store/live'
import { startBeep } from './beep'
import './HandAlarmBanner.css'

const BEEP_INTERVAL_MS = 1000

/** Global hand-in-chamber alarm: shown over every screen while `handAlert` is set, beeping each second. */
export function HandAlarmBanner() {
  const handAlert = useLive((s) => s.handAlert)

  useEffect(() => {
    if (!handAlert) return
    return startBeep(BEEP_INTERVAL_MS)
  }, [handAlert])

  if (!handAlert) return null
  return (
    <div className="hand-alarm" role="alert">
      <WarnIcon size={40} className="hand-alarm__icon" />
      <strong className="hand-alarm__title">경보 — 손 감지</strong>
      <span className="hand-alarm__sep" aria-hidden="true">
        ·
      </span>
      <span className="hand-alarm__msg">챔버 안에 손이 있습니다 — 안전을 확인하세요</span>
    </div>
  )
}
