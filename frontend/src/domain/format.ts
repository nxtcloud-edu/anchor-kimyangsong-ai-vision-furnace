/** Display formatting for stages and temperatures, matching the reference screens. */

const DASH = '–'

/** Backend stage names number repeats as "가열 1"; the UI shows "가열 (1)". */
export function stageLabel(name: string): string {
  return name.replace(/\s+(\d+)$/, ' ($1)')
}

/** 1530 → "1,530°C". */
export function formatTemp(c: number | null | undefined): string {
  if (c === null || c === undefined) return DASH
  return `${Math.round(c).toLocaleString('en-US')}°C`
}

/** 5 → "5°C/분"; no rate → "–". */
export function formatRate(rate: number | null | undefined): string {
  if (!rate) return DASH
  return `${rate.toLocaleString('en-US')}°C/분`
}

/** Chart axis label: 0 → "00:00", 100 min → "1:40:00". */
export function formatAxisTime(minutes: number): string {
  const s = Math.round(minutes * 60)
  if (s === 0) return '00:00'
  const p = (n: number) => String(n).padStart(2, '0')
  return `${Math.floor(s / 3600)}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`
}

export { DASH }
