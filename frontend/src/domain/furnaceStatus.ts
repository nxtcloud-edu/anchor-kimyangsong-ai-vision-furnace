import type { FurnaceState, Stage } from '../api/types'

export type StatusTone = 'idle' | 'heat' | 'cool' | 'paused' | 'done'
export type StatusBadge = { label: string; tone: StatusTone }

/** True while a schedule run owns the furnace (its schedule is what home shows). */
export function isRunActive(furnace: FurnaceState | null | undefined): boolean {
  return !!furnace && furnace.schedule_id != null && (furnace.status === 'running' || furnace.status === 'paused')
}

/** True while the furnace runs anything 정지 can end: a schedule run or 가마청소 / 나이트모드 / 진공 테스트. */
export function isStoppable(furnace: FurnaceState | null | undefined): boolean {
  if (!furnace) return false
  return isRunActive(furnace) || furnace.status === 'cleaning' || furnace.status === 'night' || furnace.status === 'vacuum_test'
}

/** Badge on the furnace illustration: 시작 대기 / 가열 중 / 냉각 중 / 일시정지 / 완료. */
export function statusBadge(furnace: FurnaceState | null | undefined, stage?: Stage): StatusBadge {
  switch (furnace?.status) {
    case 'running':
      return stage && (stage.kind === 'cool' || stage.kind === 'open')
        ? { label: '냉각 중', tone: 'cool' }
        : { label: '가열 중', tone: 'heat' }
    case 'cleaning':
    case 'night':
      return furnace.setpoint_c < furnace.temp_c - 1 ? { label: '냉각 중', tone: 'cool' } : { label: '가열 중', tone: 'heat' }
    case 'paused':
      return { label: '일시정지', tone: 'paused' }
    case 'done':
      return { label: '완료', tone: 'done' }
    default:
      return { label: '시작 대기', tone: 'idle' }
  }
}
