import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from './client'
import type { ContentHubList, Schedule } from './types'

/** GET /contenthub with only the filters that are set (e.g. "?brand=3M"). */
export function contentHubPath(q: string, brand: string | null): string {
  const params = new URLSearchParams()
  if (q.trim()) params.set('q', q.trim())
  if (brand) params.set('brand', brand)
  const qs = params.toString()
  return qs ? `/contenthub?${qs}` : '/contenthub'
}

export function useContentHub(q: string, brand: string | null) {
  return useQuery({
    queryKey: ['contenthub', q.trim(), brand],
    queryFn: () => api.get<ContentHubList>(contentHubPath(q, brand)),
    placeholderData: keepPreviousData,
  })
}

/** Copies a preset into the schedule list (folder "콘텐츠허브"). */
export const downloadPreset = (id: string) => api.post<Schedule>(`/contenthub/${encodeURIComponent(id)}/download`)
