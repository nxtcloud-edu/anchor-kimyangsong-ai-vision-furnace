import type {
  DetectionResult,
  DetectionSummary,
  QualityResult,
  QualityVerdict,
  StackHeightResult,
  StackJudgement,
  VisionEvent,
} from '../../../api/types'

/** Narrow a VisionEvent's result/judgement unions by task. Errors and empty events give null. */
export function detectionOf(ev: VisionEvent | null | undefined): { result: DetectionResult; summary: DetectionSummary } | null {
  if (!ev || ev.error || ev.result?.task !== 'detection' || !ev.judgement || !('counts' in ev.judgement)) return null
  return { result: ev.result, summary: ev.judgement }
}

export function qualityOf(ev: VisionEvent | null | undefined): { result: QualityResult; verdict: QualityVerdict } | null {
  if (!ev || ev.error || ev.result?.task !== 'quality' || !ev.judgement || !('verdict' in ev.judgement)) return null
  return { result: ev.result, verdict: ev.judgement }
}

export function stackOf(ev: VisionEvent | null | undefined): { result: StackHeightResult; judgement: StackJudgement } | null {
  if (!ev || ev.error || ev.result?.task !== 'stack_height' || !ev.judgement || !('tiers' in ev.judgement)) return null
  return { result: ev.result, judgement: ev.judgement }
}
