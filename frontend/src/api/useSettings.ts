import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '../components/toastStore'
import { api } from './client'
import { errorMessage } from './errors'
import type { components } from './schema'

export type DeviceSettings = components['schemas']['DeviceSettings']
export type SettingsPatch = components['schemas']['SettingsPatch']

export const SETTINGS_KEY = ['settings'] as const

/** Device settings (`/api/settings`). `save` resolves true on success (toast "저장했습니다") and false after an error toast. */
export function useSettings() {
  const qc = useQueryClient()
  const query = useQuery({ queryKey: SETTINGS_KEY, queryFn: () => api.get<DeviceSettings>('/settings') })
  const mutation = useMutation({
    mutationFn: (patch: SettingsPatch) => api.patch<DeviceSettings>('/settings', patch),
    onSuccess: (next) => qc.setQueryData(SETTINGS_KEY, next),
  })
  const save = async (patch: SettingsPatch): Promise<boolean> => {
    try {
      await mutation.mutateAsync(patch)
      toast('저장했습니다', 'success')
      return true
    } catch (e) {
      toast(errorMessage(e), 'error')
      return false
    }
  }
  return { data: query.data, save, saving: mutation.isPending }
}
