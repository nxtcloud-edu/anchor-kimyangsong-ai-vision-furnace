import type { FurnaceState, Schedule } from '../api/types'
import { isRunActive } from './furnaceStatus'

/**
 * The schedule home and the top bar show: the running one if a run is active, else the one picked
 * on the schedule screen, else the first favorite (else the first schedule).
 */
export function resolveCurrentSchedule(
  schedules: Schedule[] | undefined,
  furnace: FurnaceState | null | undefined,
  selectedId: number | null,
): Schedule | undefined {
  if (!schedules?.length) return undefined
  if (isRunActive(furnace)) return schedules.find((s) => s.id === furnace!.schedule_id)
  return (
    (selectedId != null ? schedules.find((s) => s.id === selectedId) : undefined) ??
    schedules.find((s) => s.favorite) ??
    schedules[0]
  )
}
