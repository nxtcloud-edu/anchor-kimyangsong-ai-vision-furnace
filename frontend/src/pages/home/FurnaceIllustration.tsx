import type { StatusBadge } from '../../domain/furnaceStatus'
import './FurnaceIllustration.css'

type Props = { badge: StatusBadge; tempC: number }

/** The furnace drawn as in refs 020/021: head with status badge, tray disc, base with temperature window. */
export function FurnaceIllustration({ badge, tempC }: Props) {
  const active = badge.tone === 'heat' || badge.tone === 'cool'
  return (
    <div className={`furnace furnace--${badge.tone}${active ? ' furnace--active' : ''}`}>
      <div className="furnace__body" />
      <div className="furnace__glow" aria-hidden="true" />
      <div className="furnace__badge">
        <span className="furnace__mark" aria-hidden="true" />
        <span>{badge.label}</span>
      </div>
      <div className="furnace__disc" aria-hidden="true" />
      <div className="furnace__window">{Math.round(tempC)}°C</div>
      <div className="furnace__foot furnace__foot--l" aria-hidden="true" />
      <div className="furnace__foot furnace__foot--r" aria-hidden="true" />
    </div>
  )
}
