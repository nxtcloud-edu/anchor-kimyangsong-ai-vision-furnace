import type { Stage } from '../api/types'
import { profilePoints } from './profile'

/** Backend MAX_TARGET_C. */
export const MAX_TARGET_C = 1560

/** Stage tabs of the edit/add screens (refs 005/006). "시작" is the dry stage. */
export const STAGE_TABS = ['시작', '가열 1', '가열 2', '가열 3', '가열 4', '냉각 1', '냉각 2', '오픈 온도'] as const
export type StageTab = (typeof STAGE_TABS)[number]

/** The editable values of a stage (graph chips and StageForm fields). */
export type StageField = 'target' | 'rate' | 'hold'

export type HeatCount = 1 | 2 | 3 | 4
export const HEAT_COUNTS: HeatCount[] = [1, 2, 3, 4]

const DEFAULT_HEAT: Stage = { name: '가열 1', kind: 'heat', target_c: 900, rate_c_per_min: 20, hold_min: 0 }

/** Stages a new schedule starts from (ref 006: 시작 10°C, two heat and two cool stages, open). */
export const NEW_SCHEDULE_STAGES: Stage[] = [
  { name: '건조', kind: 'dry', target_c: 10, rate_c_per_min: null, hold_min: 0 },
  { name: '가열 1', kind: 'heat', target_c: 900, rate_c_per_min: 20, hold_min: 0 },
  { name: '가열 2', kind: 'heat', target_c: 1530, rate_c_per_min: 5, hold_min: 120 },
  { name: '냉각 1', kind: 'cool', target_c: 900, rate_c_per_min: 15, hold_min: 0 },
  { name: '냉각 2', kind: 'cool', target_c: 300, rate_c_per_min: 20, hold_min: 0 },
  { name: '오픈 온도', kind: 'open', target_c: 300, rate_c_per_min: null, hold_min: 0 },
]

export function heatStageCount(stages: Stage[]): number {
  return stages.filter((s) => s.kind === 'heat').length
}

/**
 * Exactly `n` heat stages. Growing clones the last heat stage as "가열 k"; shrinking drops from the
 * end. Dry, cool and open stages are kept in place.
 */
export function setHeatStageCount(stages: Stage[], n: HeatCount): Stage[] {
  const heats = stages.filter((s) => s.kind === 'heat').slice(0, n)
  while (heats.length < n) {
    const last = heats.at(-1) ?? DEFAULT_HEAT
    heats.push({ ...last, name: `가열 ${heats.length + 1}` })
  }
  const firstHeat = stages.findIndex((s) => s.kind === 'heat')
  const rest = stages.filter((s) => s.kind !== 'heat')
  // Without heat stages, insert after the leading dry stage(s).
  const at = firstHeat >= 0 ? firstHeat : rest.findIndex((s) => s.kind !== 'dry')
  const insertAt = at < 0 ? rest.length : at
  return [...rest.slice(0, insertAt), ...heats, ...rest.slice(insertAt)]
}

/** Index of the stage a tab edits, or -1 when that stage does not exist (tab disabled). */
export function stageIndexForTab(stages: Stage[], tab: StageTab): number {
  if (tab === '시작') return stages.findIndex((s) => s.kind === 'dry')
  if (tab === '오픈 온도') return stages.findIndex((s) => s.kind === 'open')
  const [word, num] = tab.split(' ')
  const kind = word === '가열' ? 'heat' : 'cool'
  let seen = 0
  for (let i = 0; i < stages.length; i++) {
    if (stages[i].kind === kind && ++seen === Number(num)) return i
  }
  return -1
}

/** First problem with a stage, as user-facing text, or null. */
export function validateStage(s: Stage): string | null {
  if (!Number.isFinite(s.target_c) || !Number.isFinite(s.hold_min)) return '숫자를 입력하세요'
  if (s.target_c > MAX_TARGET_C) return '목표 온도는 최대 1,560°C입니다'
  if ((s.kind === 'heat' || s.kind === 'cool') && !(s.rate_c_per_min != null && s.rate_c_per_min > 0)) {
    return '속도는 0보다 커야 합니다'
  }
  if (s.hold_min < 0) return '유지 시간은 0 이상이어야 합니다'
  return null
}

export function validateStages(stages: Stage[]): string | null {
  for (const s of stages) {
    const e = validateStage(s)
    if (e) return e
  }
  return null
}

/** Highest target (backend `max_temp`: dry stages excluded). */
export function maxTemp(stages: Stage[]): number {
  return Math.max(0, ...stages.filter((s) => s.kind !== 'dry').map((s) => s.target_c))
}

/** Schedule duration in minutes by the backend `total_minutes` rule. */
export function totalMinutes(stages: Stage[], ambient = 25): number {
  return profilePoints(stages, ambient).at(-1)?.tMin ?? 0
}

/** Minutes → "H:MM" (ref 017 총시간, e.g. 362 → "6:02"). */
export function formatHM(minutes: number): string {
  const m = Math.max(0, Math.round(minutes))
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`
}
