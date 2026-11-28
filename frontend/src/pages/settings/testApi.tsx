import { vi } from 'vitest'
import type { Call } from './testUtils'

export const DEVICE = {
  model: 'AIVEX',
  serial: 'AVX-2026-0001',
  system_version: 'Raspberry Pi OS 12 (bookworm) (STM 2.36) (H/W 1.2)',
  cpu: 'ARM Cortex-A76 4 core 2.4 GHz',
  memory: '4 GB',
  ip: '192.168.0.50',
  versions: { hardware: '1.2', software: '2.2.0', firmware: '2.36', os: 'Raspberry Pi OS 12 (bookworm)' },
}

export const NETWORKS = [
  { ssid: 'HAEWOO-OFFICE', signal: 86, band: '5 GHz', secured: true, connected: true },
  { ssid: 'HAEWOO-GUEST', signal: 64, band: null, secured: true, connected: false },
  { ssid: 'DentalLab_2G', signal: 41, band: null, secured: true, connected: false },
  { ssid: 'Free_WiFi', signal: 28, band: null, secured: false, connected: false },
]

/** Stubs fetch by "METHOD /api/path" → JSON body; records every call. Unknown routes answer {}. */
export function stubRoutes(routes: Record<string, unknown>) {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      const body = init?.body ? JSON.parse(String(init.body)) : undefined
      calls.push({ method, url, body })
      const hit = routes[`${method} ${url}`]
      return new Response(JSON.stringify(hit ?? {}), { status: 200 })
    }),
  )
  return calls
}
