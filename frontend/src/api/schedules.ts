import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import type { Schedule } from './types'

export const SCHEDULES_KEY = ['schedules'] as const

export function useSchedules() {
  return useQuery({ queryKey: SCHEDULES_KEY, queryFn: () => api.get<Schedule[]>('/schedules') })
}
