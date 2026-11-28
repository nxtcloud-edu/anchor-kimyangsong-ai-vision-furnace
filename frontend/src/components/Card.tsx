import type { HTMLAttributes } from 'react'
import './Card.css'

type Props = HTMLAttributes<HTMLDivElement> & { variant?: 'card' | 'panel' | 'inset' }

/** Bordered rounded surface. `panel` = large outer container, `card` = inner card, `inset` = dark well. */
export function Card({ variant = 'card', className = '', ...rest }: Props) {
  return <div className={`card card--${variant} ${className}`.trim()} {...rest} />
}
