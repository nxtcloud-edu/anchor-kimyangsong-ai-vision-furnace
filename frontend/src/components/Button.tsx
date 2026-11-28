import type { ButtonHTMLAttributes } from 'react'
import './Button.css'

export type ButtonVariant = 'secondary' | 'primary' | 'outline' | 'danger' | 'ghost'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }

/** Screenshot button styles: teal gradient primary, dark secondary, green-outline confirm, red danger. */
export function Button({ variant = 'secondary', className = '', type = 'button', ...rest }: Props) {
  return <button type={type} className={`btn btn--${variant} ${className}`.trim()} {...rest} />
}
