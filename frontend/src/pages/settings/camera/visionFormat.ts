import type { DetectedObject, ModelInfo, SeatOffset, StackStatus } from '../../../api/types'
import type { CountKey } from './colors'
import { apiUrl } from '../../../api/base'

/**
 * Display formatting for vision events. No judgement here: statuses, counts and verdicts come from
 * the server's `judgement`; these helpers only turn them into the reference screen's text.
 */

export const COUNT_ROWS: { key: CountKey; label: string }[] = [
  { key: 'single_pre', label: '단일 보철 · 소성 전' },
  { key: 'single_post', label: '단일 보철 · 소성 후' },
  { key: 'bridge_pre', label: '브릿지 · 소성 전' },
  { key: 'bridge_post', label: '브릿지 · 소성 후' },
  { key: 'hand', label: '손 (안전 경보)' },
]

const KIND_LABEL: Record<DetectedObject['kind'], string> = { single: '단일', bridge: '브릿지', hand: '손' }

/** Box caption, e.g. "단일 0.91". */
export const objectLabel = (o: DetectedObject) => `${KIND_LABEL[o.kind]} ${o.score.toFixed(2)}`

/** Colour key of a detected box (same keys as the server's counts). */
export const objectColorKey = (o: DetectedObject): CountKey =>
  o.kind === 'hand' ? 'hand' : (`${o.kind}_${o.sinter ?? 'pre'}` as CountKey)

const signed = (n: number, digits = 1) => `${n >= 0 ? '+' : ''}${n.toFixed(digits)}`

/** 위험선 row: "넘음 · +74 px (~123.3 mm)" above the line, "선 아래 · -15 px" otherwise. */
export function formatLineDelta(overPx: number, overMm: number | null): string {
  const px = Math.round(overPx)
  if (px > 0) return `넘음 · +${px} px${overMm == null ? '' : ` (~${overMm.toFixed(1)} mm)`}`
  return `선 아래 · ${px} px`
}

const SEAT_TAG: Record<StackStatus, string> = { ok: 'OK', off_seat: 'OFF SEAT', too_tall: 'CHECK', unknown: 'CHECK' }

/** 위치 row: "OK u +2.3 v +1.7" / "OFF SEAT u +8.7 v +15.1" (CHECK when the seat was not judged). */
export const formatSeat = (o: SeatOffset, status: StackStatus) => `${SEAT_TAG[status]} u ${signed(o.u)} v ${signed(o.v)}`

/** 높이 (참고) row. */
export const formatHeight = (mm: number | null) => (mm == null ? '--' : `~${mm.toFixed(1)} mm`)

/** Model footer: "mock-detector 0.1.0 · 495 ms". */
export const formatModel = (m: ModelInfo, ms: number) => `${m.name} ${m.version} · ${Math.round(ms)} ms`

export type Tone = 'ok' | 'alarm' | 'warn' | 'busy'

/** CRUCIBLE row: flag + value, as on the device HUD. */
export const CRUCIBLE_TEXT: Record<StackStatus, { flag: string; tone: Tone; value: string }> = {
  ok: { flag: 'POS OK', tone: 'ok', value: 'OK' },
  too_tall: { flag: 'ALARM', tone: 'alarm', value: 'TOO TALL' },
  off_seat: { flag: 'ALARM', tone: 'alarm', value: 'OFF SEAT' },
  unknown: { flag: 'CHECK', tone: 'warn', value: '--' },
}

export const STACK_STATUS_TEXT: Record<StackStatus, string> = {
  ok: '정상 (ok)',
  too_tall: '너무 높음 (too_tall)',
  off_seat: '위치 이탈 (off_seat)',
  unknown: '확인 불가 (unknown)',
}

export const STACK_TONE: Record<StackStatus, Tone> = { ok: 'ok', too_tall: 'alarm', off_seat: 'alarm', unknown: 'warn' }

/** Caption under the stack frame: "정상 2단" / "높이 초과 (TOO TALL)" / "1단 쏠림". */
export function stackCaption(status: StackStatus, tiers: number): string {
  if (status === 'ok') return `정상 ${tiers}단`
  if (status === 'too_tall') return '높이 초과 (TOO TALL)'
  if (status === 'off_seat') return `${tiers}단 쏠림`
  return '도가니 확인 필요'
}

export const frameUrl = (frameId: string) => apiUrl(`/vision/frames/${encodeURIComponent(frameId)}.jpg`)

/** Panel card copy while there is no result yet, and under an error title. */
export const BUSY_CARD = { title: '분석 중…', message: '카메라 영상을 AI 모델이 읽는 중입니다' }
export const IDLE_CARD = { title: '대기 중', message: '다시 재기를 누르면 측정합니다' }
export const ERROR_MESSAGE = '잠시 후 다시 재기를 눌러 주세요'
