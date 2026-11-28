import { resolveCurrentSchedule } from '../domain/currentSchedule'
import { isRunActive } from '../domain/furnaceStatus'
import { useLive } from '../store/live'
import { useSelection } from '../store/selection'
import { useSchedules } from './schedules'
import type { Schedule } from './types'

/** Current schedule by the shared rule (see resolveCurrentSchedule), plus a name usable before the list loads. */
export function useCurrentSchedule(): { schedule: Schedule | undefined; name: string } {
  const furnace = useLive((s) => s.furnace)
  const selectedId = useSelection((s) => s.selectedScheduleId)
  const { data } = useSchedules()
  const schedule = resolveCurrentSchedule(data, furnace, selectedId)
  const name = (isRunActive(furnace) ? furnace!.schedule_name : undefined) || schedule?.name || ''
  return { schedule, name }
}
