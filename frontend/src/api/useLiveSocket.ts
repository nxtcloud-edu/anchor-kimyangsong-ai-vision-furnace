import { useEffect } from 'react'
import { useLive } from '../store/live'
import type { WsMessage } from './types'

const MAX_DELAY_MS = 10_000

/** Reconnect delay for the n-th consecutive attempt: 1, 2, 4, 8, 10, 10… seconds. */
export const backoffMs = (attempt: number) => Math.min(1000 * 2 ** attempt, MAX_DELAY_MS)

function absoluteWsUrl(url: string): string {
  if (/^wss?:\/\//.test(url)) return url
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${proto}//${window.location.host}${url}`
}

/** Keeps one WebSocket to the backend open, routing messages into the live store. */
export function useLiveSocket(url = '/ws'): void {
  useEffect(() => {
    const { apply, setConnection } = useLive.getState()
    let socket: WebSocket | null = null
    let timer: ReturnType<typeof setTimeout> | undefined
    let attempt = 0
    let disposed = false

    const connect = () => {
      const ws = new WebSocket(absoluteWsUrl(url))
      socket = ws
      ws.onopen = () => {
        attempt = 0
        setConnection('open')
      }
      ws.onmessage = (e: MessageEvent<string>) => {
        try {
          apply(JSON.parse(e.data) as WsMessage)
        } catch {
          // ignore malformed frames
        }
      }
      ws.onclose = () => {
        if (disposed || socket !== ws) return
        setConnection('closed')
        timer = setTimeout(connect, backoffMs(attempt))
        attempt += 1
      }
    }

    connect()
    return () => {
      disposed = true
      clearTimeout(timer)
      socket?.close()
    }
  }, [url])
}
