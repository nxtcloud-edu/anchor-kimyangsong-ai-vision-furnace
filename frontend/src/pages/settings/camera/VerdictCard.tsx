import type { ReactNode } from 'react'
import type { Tone } from './visionFormat'
import './VerdictCard.css'

type Props = { tone: Tone; title: ReactNode; message?: ReactNode; children?: ReactNode; className?: string }

/** Coloured status card at the top of every mode panel (green 정상 / red 경보 / teal 분석 중). */
export function VerdictCard({ tone, title, message, children, className = '' }: Props) {
  return (
    <div className={`verdict verdict--${tone} ${className}`.trim()} role="status" data-tone={tone}>
      <strong className="verdict__title">{title}</strong>
      {message && <p className="verdict__msg">{message}</p>}
      {children}
    </div>
  )
}
