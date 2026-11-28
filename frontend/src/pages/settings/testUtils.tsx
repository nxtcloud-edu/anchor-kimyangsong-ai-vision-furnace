import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import { useToasts } from '../../components/toastStore'
import { Toaster } from '../../components/Toast'
import type { ReactElement } from 'react'

export const SETTINGS = {
  idle_temp_c: 300,
  night_hold_c: 100,
  tray_limit_c: 400,
  temp_offset_c: 0,
  safe_mode: { enabled: false, wait_min: 30 },
}

export type Call = { method: string; url: string; body: unknown }

/** Stubs fetch: GET /api/settings → `settings`; PATCH → `patchResponse` (default echo); POST → {}. */
export function stubSettingsApi(opts: { patchStatus?: number; settings?: typeof SETTINGS } = {}) {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      const body = init?.body ? JSON.parse(String(init.body)) : undefined
      calls.push({ method, url, body })
      if (method === 'PATCH') {
        if (opts.patchStatus && opts.patchStatus !== 200) return new Response('{}', { status: opts.patchStatus })
        return new Response(JSON.stringify({ ...(opts.settings ?? SETTINGS), ...body }), { status: 200 })
      }
      if (method === 'POST') return new Response('{}', { status: 200 })
      return new Response(JSON.stringify(opts.settings ?? SETTINGS), { status: 200 })
    }),
  )
  return calls
}

export function renderWithQuery(ui: ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      {ui}
      <Toaster />
    </QueryClientProvider>,
  )
}

// Toasts live in a global store; don't let them leak into the next test.
afterEach(() => useToasts.setState({ items: [] }))
