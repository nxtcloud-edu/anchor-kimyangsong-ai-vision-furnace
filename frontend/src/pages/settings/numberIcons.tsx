import type { ReactNode } from 'react'
import { HeatIcon } from '../../components/icons'

export type BadgeTone = 'amber' | 'teal' | 'green'

/** 126px round icon badge on the left card of the numeric settings screens. */
export function IconBadge({ tone, children }: { tone: BadgeTone; children: ReactNode }) {
  return <div className={`numset__badge numset__badge--${tone}`}>{children}</div>
}

export const HeatBadgeIcon = () => <HeatIcon size={58} />

export const TrayUpDownIcon = () => (
  <svg width="54" height="56" viewBox="0 0 54 56" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="butt" strokeLinejoin="miter" aria-hidden>
    <path d="M14 53V8M3 20 14 7l11 13" />
    <path d="M40 3v45M29 36l11 13 11-13" />
  </svg>
)

export const PlusMinusIcon = () => (
  <svg width="44" height="48" viewBox="0 0 36 40" fill="none" stroke="currentColor" strokeWidth="6" aria-hidden>
    <path d="M18 3v20M8 13h20M7 35h22" />
  </svg>
)

/** Half-filled circle (나이트모드). */
export const HalfMoonIcon = () => (
  <svg width="54" height="54" viewBox="0 0 54 54" aria-hidden>
    <circle cx="27" cy="27" r="24" fill="none" stroke="currentColor" strokeWidth="5" />
    <path d="M27 3a24 24 0 0 0 0 48Z" fill="currentColor" />
  </svg>
)

/** Crescent moon (세이프모드). */
export const CrescentIcon = () => (
  <svg width="38" height="50" viewBox="0 0 38 50" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinejoin="round" aria-hidden>
    <path d="M24 4C11 6 4 15 4 26s8 19 21 20C16 40 14 32 14 26 14 17 17 9 24 4Z" />
  </svg>
)
