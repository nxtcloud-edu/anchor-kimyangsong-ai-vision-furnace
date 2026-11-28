import type { Stage } from '../api/types'

export type ProfilePoint = { tMin: number; c: number }

/** Default cooling slope of an `open` stage without a rate (backend OPEN_COOL_RATE_C_PER_MIN). */
const OPEN_COOL_RATE_C_PER_MIN = 20

/** Setpoint slope in °C/min, or null when the stage does not move the setpoint (backend `ramp_rate`). */
function rampRate(stage: Stage): number | null {
  if (stage.kind === 'dry') return null
  if (stage.kind === 'open') return stage.rate_c_per_min || OPEN_COOL_RATE_C_PER_MIN
  return stage.rate_c_per_min ?? null
}

/**
 * Target temperature profile as corner points (minutes, °C), using the same rule as the backend
 * `total_minutes`: ramps at the stage rate from the previous target, then holds. The last point's
 * `tMin` equals the schedule's total duration.
 */
export function profilePoints(stages: Stage[], ambient = 25): ProfilePoint[] {
  let t = 0
  let c = ambient
  const points: ProfilePoint[] = [{ tMin: 0, c }]
  for (const stage of stages) {
    const rate = rampRate(stage)
    if (rate) {
      const dt = Math.abs(stage.target_c - c) / rate
      c = stage.target_c
      if (dt > 0) {
        t += dt
        points.push({ tMin: t, c })
      }
    }
    if (stage.hold_min > 0) {
      t += stage.hold_min
      points.push({ tMin: t, c })
    }
  }
  return points
}

const pad2 = (n: number) => String(n).padStart(2, '0')

/** Seconds → "HH:MM:SS" (e.g. 21750 → "06:02:30"). */
export function formatHMS(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  return `${pad2(Math.floor(s / 3600))}:${pad2(Math.floor((s % 3600) / 60))}:${pad2(s % 60)}`
}
