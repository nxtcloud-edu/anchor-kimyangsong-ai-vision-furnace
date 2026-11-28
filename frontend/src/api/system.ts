import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import type { components } from './schema'

export type DeviceInfo = components['schemas']['DeviceInfo']
export type Network = components['schemas']['Network']
export type UpdateCheck = components['schemas']['UpdateCheck']

export const DEVICE_KEY = ['system', 'device'] as const
export const NETWORKS_KEY = ['system', 'networks'] as const

export function useDevice() {
  return useQuery({ queryKey: DEVICE_KEY, queryFn: () => api.get<DeviceInfo>('/system/device') })
}

export function useNetworks() {
  return useQuery({ queryKey: NETWORKS_KEY, queryFn: () => api.get<Network[]>('/system/networks') })
}

/** Simulated system actions (`/api/system/*`). */
export const systemApi = {
  rescan: () => api.post<Network[]>('/system/networks/rescan'),
  connect: (ssid: string, password?: string) => api.post<Network[]>('/system/networks/connect', { ssid, password }),
  disconnect: () => api.post<Network[]>('/system/networks/disconnect'),
  checkUpdate: () => api.post<UpdateCheck>('/system/update/check'),
  reset: () => api.post<{ ok: boolean }>('/system/reset'),
  register: (body: { email: string; password: string; alias: string; location: string }) =>
    api.post<{ ok: boolean }>('/system/register', body),
}
