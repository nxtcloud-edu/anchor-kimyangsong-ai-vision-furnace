import type { ReactNode } from 'react'
import './PanelRow.css'

type Props = { label: string; children: ReactNode; dot?: string; dim?: boolean; tone?: 'alarm' | 'ok' | 'muted' }

/** One divider-separated label/value row of a mode panel (colour dot optional). */
export function PanelRow({ label, children, dot, dim, tone }: Props) {
  return (
    <div className={`prow${tone ? ` prow--${tone}` : ''}`} data-row data-zero={dim === undefined ? undefined : String(dim)}>
      {dot && <span className="prow__dot" style={{ background: dot }} aria-hidden="true" />}
      <span className="prow__label">{label}</span>
      <span className="prow__value">{children}</span>
    </div>
  )
}
