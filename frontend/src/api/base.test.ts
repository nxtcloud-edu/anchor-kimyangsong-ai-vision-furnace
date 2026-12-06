import { describe, expect, test } from 'vitest'
import { apiUrl, wsUrl } from './base'

describe('api base', () => {
  test('same-origin by default', () => {
    expect(apiUrl('/settings', '')).toBe('/api/settings')
    expect(wsUrl('/ws', '', { protocol: 'https:', host: 'x.io' })).toBe('wss://x.io/ws')
    expect(wsUrl('/ws', '', { protocol: 'http:', host: 'localhost:5173' })).toBe('ws://localhost:5173/ws')
  })
  test('external backend', () => {
    expect(apiUrl('/settings', 'https://api.example.com/')).toBe('https://api.example.com/api/settings')
    expect(wsUrl('/ws', 'https://api.example.com', { protocol: 'https:', host: 'ui.io' })).toBe('wss://api.example.com/ws')
    expect(wsUrl('/ws', 'http://10.0.0.1:8000', { protocol: 'http:', host: 'ui.io' })).toBe('ws://10.0.0.1:8000/ws')
  })
})
