import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import type { Schedule } from './types'

export const SCHEDULES_KEY = ['schedules'] as const

export function useSchedules() {
  return useQuery({ queryKey: SCHEDULES_KEY, queryFn: () => api.get<Schedule[]>('/schedules') })
}

/** Schedule CRUD (`/api/schedules*`). A running schedule refuses update/delete with ApiError(409). */
export const scheduleApi = {
  get: (id: number) => api.get<Schedule>(`/schedules/${id}`),
  create: (s: Schedule) => api.post<Schedule>('/schedules', { ...s, id: null }),
  update: (s: Schedule & { id: number }) => api.put<Schedule>(`/schedules/${s.id}`, s),
  remove: (id: number) => api.del(`/schedules/${id}`),
  favorite: (id: number, favorite: boolean) => api.post<Schedule>(`/schedules/${id}/favorite`, { favorite }),
}
