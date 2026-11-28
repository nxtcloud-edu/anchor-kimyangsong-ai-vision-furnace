import { create } from 'zustand'
import type { FurnaceState, Mode, VisionEvent, WsMessage } from '../api/types'

export type Connection = 'connecting' | 'open' | 'closed'

export interface LiveState {
  furnace: FurnaceState | null
  handAlert: boolean
  vision: Partial<Record<Mode, VisionEvent>>
  speed: number
  connection: Connection
  apply: (msg: WsMessage) => void
  setConnection: (c: Connection) => void
}

/** Live server state pushed over /ws. */
export const useLive = create<LiveState>()((set) => ({
  furnace: null,
  handAlert: false,
  vision: {},
  speed: 1,
  connection: 'connecting',
  setConnection: (connection) => set({ connection }),
  apply: (msg) => {
    switch (msg.type) {
      case 'hello':
        set({ handAlert: msg.data.hand, speed: msg.data.speed })
        break
      case 'furnace':
        set({ furnace: msg.data })
        break
      case 'vision':
        set((s) => ({ vision: { ...s.vision, [msg.data.mode]: msg.data } }))
        break
      case 'alarm':
        set({ handAlert: msg.data.hand })
        break
    }
  },
}))
