import { api } from './client'
import type { FurnaceState, StartResponse } from './types'

export type LiftAction = 'up' | 'down' | 'stop'

/** Furnace commands (`/api/furnace/*`). Each resolves to the new state; refusals throw ApiError(409). */
export const furnaceApi = {
  start: (scheduleId: number) => api.post<StartResponse>('/furnace/start', { schedule_id: scheduleId }),
  stop: () => api.post<FurnaceState>('/furnace/stop'),
  lift: (action: LiftAction) => api.post<FurnaceState>('/furnace/lift', { action }),
}
