import { useId } from 'react'
import { formatAxisTime } from '../../domain/format'
import type { ProfilePoint } from '../../domain/profile'
import './TempChart.css'

type Props = {
  profile: ProfilePoint[]
  /** Measured temperature samples as [elapsed seconds, °C]. */
  history: [number, number][]
  totalMin: number
  /** Overall progress 0..1. */
  progress: number
}

// Plot box in panel coordinates (ref 020: plot x 555–1205, y 488 = 0°C, y 284 = 1,500°C on the stage).
const W = 813
const H = 300
const X0 = 106
const X1 = 756
const Y0 = 260
const Y_TOP_GRID = 56
const TEMP_STEP = 500
const TIME_STEPS_MIN = [5, 10, 15, 20, 30, 40, 50, 60, 100, 120, 180, 240, 300, 600]

function timeTicks(totalMin: number): number[] {
  const step = TIME_STEPS_MIN.find((s) => Math.floor(totalMin / s) <= 3) ?? TIME_STEPS_MIN.at(-1)!
  const ticks: number[] = []
  for (let t = 0; t < totalMin - step * 0.35; t += step) ticks.push(t)
  ticks.push(totalMin)
  return ticks
}

/** Target profile (dashed), measured temperature (orange, shaded) and overall progress (ref 020/021). */
export function TempChart({ profile, history, totalMin, progress }: Props) {
  const gradId = useId()
  const maxC = Math.max(TEMP_STEP, ...profile.map((p) => p.c))
  const gridMax = Math.max(TEMP_STEP, Math.floor(maxC / TEMP_STEP) * TEMP_STEP)
  const span = totalMin > 0 ? totalMin : 1
  const x = (min: number) => X0 + (Math.min(min, span) / span) * (X1 - X0)
  const y = (c: number) => Y0 - (c / gridMax) * (Y0 - Y_TOP_GRID)
  const path = (pts: [number, number][]) => pts.map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`).join(' ')

  const target = path(profile.map((p) => [x(p.tMin), y(p.c)]))
  const measured: [number, number][] = history.map(([s, c]) => [x(s / 60), y(c)])
  const area = measured.length > 1 ? path([...measured, [measured.at(-1)![0], Y0], [measured[0][0], Y0]]) : ''
  const pct = Math.round(Math.min(1, Math.max(0, progress)) * 100)
  const temps: number[] = []
  for (let c = 0; c <= gridMax; c += TEMP_STEP) temps.push(c)

  return (
    <div className="temp-chart">
      <div className="temp-chart__legend">
        <span className="temp-chart__progress-label">전체 진행률</span>
        <span className="temp-chart__pct">{pct}%</span>
        <span className="temp-chart__key temp-chart__key--now" aria-hidden="true" />
        <span>현재 온도</span>
        <span className="temp-chart__key temp-chart__key--target" aria-hidden="true" />
        <span>목표 온도</span>
      </div>
      <svg className="temp-chart__svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="온도 그래프">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ff8a2a" stopOpacity="0.3" />
            <stop offset="1" stopColor="#ff8a2a" stopOpacity="0.04" />
          </linearGradient>
        </defs>
        <text className="temp-chart__unit" x={96} y={36} textAnchor="middle">
          °C
        </text>
        {temps.map((c) => (
          <g key={c}>
            <line className={c === 0 ? 'temp-chart__axis' : 'temp-chart__grid'} x1={X0 - 1} x2={X1} y1={y(c)} y2={y(c)} />
            <text className="temp-chart__ylabel" x={92} y={y(c)} dy="0.36em" textAnchor="end">
              {c.toLocaleString('en-US')}
            </text>
          </g>
        ))}
        {timeTicks(span).map((t) => (
          <text key={t} className="temp-chart__xlabel" x={x(t)} y={280} dy="0.36em" textAnchor="middle">
            {formatAxisTime(t)}
          </text>
        ))}
        {area && <polygon points={area} fill={`url(#${gradId})`} />}
        <polyline className="temp-chart__target" points={target} />
        {measured.length > 1 && <polyline className="temp-chart__now" points={path(measured)} />}
      </svg>
      <div className="temp-chart__bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="temp-chart__fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
