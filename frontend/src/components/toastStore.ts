import { create } from 'zustand'

export type ToastTone = 'info' | 'success' | 'warn' | 'error'
export type ToastItem = { id: number; msg: string; tone: ToastTone }

const LIFETIME_MS = 2600
let nextId = 1

export const useToasts = create<{ items: ToastItem[] }>()(() => ({ items: [] }))

/** Show a transient message at the bottom of the stage. Callable from anywhere. */
export function toast(msg: string, tone: ToastTone = 'info'): void {
  const id = nextId++
  useToasts.setState((s) => ({ items: [...s.items, { id, msg, tone }] }))
  setTimeout(() => useToasts.setState((s) => ({ items: s.items.filter((t) => t.id !== id) })), LIFETIME_MS)
}
