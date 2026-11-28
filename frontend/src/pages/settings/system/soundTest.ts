/** 소리 테스트: a short WebAudio beep at the given volume (0–100). Silent when audio is unavailable. */
export function playTestBeep(volume: number): void {
  try {
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return
    const ac = new Ctor()
    const osc = ac.createOscillator()
    const gain = ac.createGain()
    osc.type = 'sine'
    osc.frequency.value = 660
    const peak = Math.max(0.0001, (volume / 100) * 0.4)
    const t = ac.currentTime
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(peak, t + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5)
    osc.connect(gain).connect(ac.destination)
    osc.start(t)
    osc.stop(t + 0.52)
    osc.onended = () => void ac.close().catch(() => {})
  } catch {
    // no audio device
  }
}
