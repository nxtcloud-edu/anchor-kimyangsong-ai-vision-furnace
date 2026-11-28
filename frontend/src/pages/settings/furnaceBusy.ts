import type { FurnaceState } from '../../api/types'

/** True while the furnace is in a state that refuses a cleaning / vacuum start (unknown state = not busy). */
export function isFurnaceBusy(status: FurnaceState['status'] | undefined): boolean {
  return status !== undefined && status !== 'idle' && status !== 'stopped' && status !== 'done'
}
