import type { ButtonHTMLAttributes } from 'react'
import './Button.css'

export type ButtonVariant = 'secondary' | 'primary' | 'outline' | 'danger' | 'ghost'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  /** `lg` = settings action buttons (refs 002/011: 78px tall, 24px/800). */
  size?: 'md' | 'lg'
}

/** Screenshot button styles: teal gradient primary, dark secondary, green-outline confirm, red danger. */
export function Button({ variant = 'secondary', size = 'md', className = '', type = 'button', ...rest }: Props) {
  return <button type={type} className={`btn btn--${variant} ${size === 'lg' ? 'btn--lg ' : ''}${className}`.trim()} {...rest} />
}
