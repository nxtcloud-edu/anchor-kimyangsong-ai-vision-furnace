type AudioCtor = typeof AudioContext

let ctx: AudioContext | null = null

function audio(): AudioContext | null {
  const Ctor: AudioCtor | undefined =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext
  if (!Ctor) return null
  ctx ??= new Ctor()
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
  return ctx
}

function tone(): void {
  const ac = audio()
  if (!ac) return
  const osc = ac.createOscillator()
  const gain = ac.createGain()
  osc.type = 'square'
  osc.frequency.value = 880
  const t = ac.currentTime
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(0.25, t + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25)
  osc.connect(gain).connect(ac.destination)
  osc.start(t)
  osc.stop(t + 0.26)
}

/** Alarm beep now and every `intervalMs` until the returned stop function is called. */
export function startBeep(intervalMs = 1000): () => void {
  const safeTone = () => {
    try {
      tone()
    } catch {
      // audio unavailable (no device / blocked autoplay): the banner still shows
    }
  }
  safeTone()
  const id = setInterval(safeTone, intervalMs)
  return () => clearInterval(id)
}
