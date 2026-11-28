/** Overlay / panel colours for the AI-vision camera screen (task brief values). */
export const CLASS_COLORS = {
  single_pre: '#3B82F6',
  single_post: '#22C55E',
  bridge_pre: '#F59E0B',
  bridge_post: '#EAB308',
  hand: '#EF4444',
} as const

export type CountKey = keyof typeof CLASS_COLORS

/** Fill per crucible tier (tier 1 = index 0), cycling. */
export const TIER_COLORS = ['#A78BFA', '#2DD4BF', '#BEF264', '#F9A8D4']

/** Purple danger-line arc as drawn in the reference video. */
export const DANGER_COLOR = '#B620E0'

/** Selected ROI box in 양품·불량 mode (video teal). */
export const SELECT_COLOR = '#24D2CA'

export const tierColor = (tier: number) => TIER_COLORS[(((tier - 1) % TIER_COLORS.length) + TIER_COLORS.length) % TIER_COLORS.length]
