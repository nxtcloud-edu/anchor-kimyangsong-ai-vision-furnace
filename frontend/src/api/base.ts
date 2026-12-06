/**
 * Backend location. Empty (default) = same origin as the page (EC2 / docker / vite proxy).
 * Set VITE_API_BASE=https://api.example.com at build time when the UI is hosted elsewhere (e.g. Amplify).
 */
const normalize = (base: string | undefined) => (base ?? '').trim().replace(/\/+$/, '')

export const API_BASE = normalize(import.meta.env.VITE_API_BASE as string | undefined)

/** URL for a REST path under /api, e.g. apiUrl('/settings'). */
export const apiUrl = (path: string, base: string = API_BASE) => `${normalize(base)}/api${path}`

/** Absolute WebSocket URL for a path such as '/ws'. */
export function wsUrl(path: string, base: string = API_BASE, loc: Pick<Location, 'protocol' | 'host'> = window.location): string {
  if (/^wss?:\/\//.test(path)) return path
  const b = normalize(base)
  if (b) return b.replace(/^http/, 'ws') + path
  const proto = loc.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${proto}//${loc.host}${path}`
}
