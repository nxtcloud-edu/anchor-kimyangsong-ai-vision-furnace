import type { ReactNode } from 'react'
import { InfoIcon, WarnIcon } from './icons'
import './Modal.css'

type Props = {
  open: boolean
  title: ReactNode
  children?: ReactNode
  actions?: ReactNode
  icon?: 'warn' | 'info' | null
  width?: number
  className?: string
  onClose?: () => void
}

/** Dialog over a dimmed, blurred stage: icon + title header, body, right-aligned actions. */
export function Modal({ open, title, children, actions, icon = 'warn', width, className, onClose }: Props) {
  if (!open) return null
  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={className ? `modal ${className}` : 'modal'} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined} style={width ? { width } : undefined}>
        <div className="modal__head">
          {icon === 'warn' && <WarnIcon className="modal__icon--warn" />}
          {icon === 'info' && <InfoIcon className="modal__icon--info" />}
          <h2 className="modal__title">{title}</h2>
        </div>
        {children !== undefined && <div className="modal__body">{children}</div>}
        {actions && <div className="modal__foot">{actions}</div>}
      </div>
    </div>
  )
}
