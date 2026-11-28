import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../../../api/client'
import { errorMessage } from '../../../api/errors'
import type { Mode, VisionEvent } from '../../../api/types'
import { toast } from '../../../components/Toast'
import { useLive } from '../../../store/live'

export const CONTINUOUS_INTERVAL_MS = 1000

type Options = {
  /** Re-run 1 s after each run finishes (never overlapping). */
  continuous: boolean
  /** Quality target (detected object id); quality never runs without one. */
  targetId?: number
  /** When false nothing runs (AI 표시 off, or another mode is shown). Default true. */
  enabled?: boolean
}

type Runner = { event: VisionEvent | null; busy: boolean; rerun: () => void }

const keyOf = (mode: Mode, targetId?: number) => `${mode}:${targetId ?? ''}`

/**
 * Runs `POST /api/vision/run` for one mode: once when enabled (or when mode/target change), then —
 * if continuous — again 1 s after the previous request finished. Successful events are also merged
 * into the live store so other views see them. `event` is the last response for the current target.
 */
export function useVisionRunner(mode: Mode, { continuous, targetId, enabled = true }: Options): Runner {
  const [last, setLast] = useState<{ key: string; event: VisionEvent } | null>(null)
  const [busy, setBusy] = useState(false)
  const key = keyOf(mode, targetId)

  const opts = useRef({ mode, targetId, continuous, enabled, key })
  const inFlight = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const alive = useRef(true)
  /** A run was requested while one was in flight: drop that (now stale) result and run again. */
  const again = useRef(false)
  /** True from the first HTTP failure until the next success: one toast per failure streak. */
  const failing = useRef(false)

  useEffect(() => {
    opts.current = { mode, targetId, continuous, enabled, key }
  })

  const run = useCallback(async function runOnce(): Promise<void> {
    clearTimeout(timer.current)
    timer.current = undefined
    const o = opts.current
    if (!alive.current || !o.enabled || (o.mode === 'quality' && o.targetId == null)) return
    // One request at a time; a request (or target change) mid-flight is picked up when it finishes.
    if (inFlight.current) {
      again.current = true
      return
    }
    inFlight.current = true
    setBusy(true)
    const body = o.mode === 'quality' ? { mode: o.mode, target_object_id: o.targetId } : { mode: o.mode }
    let sameTarget = false
    try {
      const event = await api.post<VisionEvent>('/vision/run', body)
      sameTarget = !again.current && o.key === opts.current.key
      failing.current = false
      if (alive.current && sameTarget) {
        setLast({ key: o.key, event })
        if (!event.error) useLive.setState((s) => ({ vision: { ...s.vision, [event.mode]: event } }))
      }
    } catch (e) {
      sameTarget = !again.current && o.key === opts.current.key
      if (alive.current && sameTarget) {
        const message = errorMessage(e)
        if (!failing.current) toast(message, 'error')
        failing.current = true
        // Keep the failure visible in the panel card while the toast stays quiet.
        setLast({ key: o.key, event: { mode: o.mode, frame_id: '', result: null, judgement: null, error: message } })
      }
    } finally {
      inFlight.current = false
      again.current = false
      if (alive.current) setBusy(false)
    }
    if (!alive.current) return
    const now = opts.current
    if (!sameTarget) {
      void runOnce()
    } else if (now.continuous && now.enabled) {
      timer.current = setTimeout(() => void runOnce(), CONTINUOUS_INTERVAL_MS)
    }
  }, [])

  // (Re)start when enabled or when the mode/target changes.
  useEffect(() => {
    if (!enabled) return
    void run()
    return () => {
      clearTimeout(timer.current)
      timer.current = undefined
    }
  }, [enabled, key, run])

  // Turning 계속 재기 on while idle starts the loop; turning it off cancels the pending tick.
  useEffect(() => {
    if (!enabled) return
    if (continuous) {
      if (!inFlight.current && timer.current === undefined) timer.current = setTimeout(() => void run(), CONTINUOUS_INTERVAL_MS)
    } else {
      clearTimeout(timer.current)
      timer.current = undefined
    }
  }, [continuous, enabled, run])

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      clearTimeout(timer.current)
    }
  }, [])

  const rerun = useCallback(() => void run(), [run])
  return { event: last && last.key === key ? last.event : null, busy, rerun }
}
