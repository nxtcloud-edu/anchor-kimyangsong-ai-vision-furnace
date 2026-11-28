import { useState } from 'react'
import { Button } from '../../../components/Button'
import { Card } from '../../../components/Card'
import { Toggle } from '../../../components/Toggle'
import { useSettings, type DeviceSettings } from '../../../api/useSettings'
import { playTestBeep } from './soundTest'
import { UsbCard } from './UsbCard'
import './SystemPage.css'

const LANGUAGES: { value: DeviceSettings['language']; label: string }[] = [
  { value: 'ko', label: '한국어' },
  { value: 'en', label: 'ENGLISH' },
  { value: 'zh', label: '简体中文' },
  { value: 'vi', label: 'Tiếng Việt' },
  { value: 'ru', label: 'Русский' },
]

const SpeakerIcon = ({ wave = true }: { wave?: boolean }) => (
  <svg width="48" height="30" viewBox="0 0 48 30" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden>
    <circle cx="10" cy="15" r="7.5" strokeWidth="2" />
    <path d="M10 7.5a7.5 7.5 0 0 0 0 15Z" fill="currentColor" stroke="none" />
    {wave && <path d="M26 6c5 5 5 13 0 18M35 2c8 8 8 18 0 26" />}
  </svg>
)

/** 시스템 환경설정 (ref 016): language, speaker volume, voice toggles and USB schedule import. */
export function SystemPage() {
  const { data, save } = useSettings()
  const [draftVol, setDraftVol] = useState<number | null>(null)
  const volume = draftVol ?? data?.volume ?? 66
  const commitVolume = (v: number) => {
    setDraftVol(null)
    if (v !== data?.volume) void save({ volume: v })
  }
  const bump = (d: number) => commitVolume(Math.min(100, Math.max(0, volume + d)))

  return (
    <div className="sys">
      <div className="sys__col">
        <Card className="sys__lang">
          <h2 className="sys__h">화면 언어</h2>
          <p className="sys__sub">화면 언어 선택</p>
          <select
            className="sys__select"
            aria-label="화면 언어"
            value={data?.language ?? 'ko'}
            onChange={(e) => void save({ language: e.target.value as DeviceSettings['language'] })}
          >
            {LANGUAGES.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </select>
          <ul className="sys__langs">
            {LANGUAGES.map((l) => (
              <li key={l.value}>{l.label}</li>
            ))}
          </ul>
        </Card>
        <Card className="sys__vol">
          <h2 className="sys__h">스피커 볼륨</h2>
          <span className="sys__out">
            출력: <b>내장 스피커</b> ▾
          </span>
          <div className="sys__volrow">
            <span className="sys__sqbtn sys__sqbtn--icon">
              <SpeakerIcon />
            </span>
            <span className="sys__pct">{volume}%</span>
            <Button className="sys__sqbtn" aria-label="볼륨 낮추기" onClick={() => bump(-5)}>
              –
            </Button>
            <Button className="sys__sqbtn" aria-label="볼륨 높이기" onClick={() => bump(5)}>
              +
            </Button>
            <Button className="sys__test" onClick={() => playTestBeep(volume)}>
              <SpeakerIcon />
              소리 테스트
            </Button>
          </div>
          <input
            className="sys__slider"
            type="range"
            min={0}
            max={100}
            aria-label="스피커 볼륨"
            value={volume}
            style={{ '--fill': `${volume}%` } as React.CSSProperties}
            onChange={(e) => setDraftVol(Number(e.target.value))}
            onPointerUp={(e) => commitVolume(Number(e.currentTarget.value))}
            onKeyUp={(e) => commitVolume(Number(e.currentTarget.value))}
          />
          <div className="sys__toggles">
            <span>음성 안내</span>
            <Toggle label="음성 안내" checked={data?.voice_guide ?? true} onChange={(v) => void save({ voice_guide: v })} />
            <span>음성 명령</span>
            <Toggle label="음성 명령" checked={data?.voice_command ?? false} onChange={(v) => void save({ voice_command: v })} />
          </div>
        </Card>
      </div>
      <UsbCard />
    </div>
  )
}
