import { useEffect } from 'react'
import type { ReactNode } from 'react'

export interface ModalDialogProps {
  open: boolean
  title: string
  subtitle?: string
  closeOnBackdrop?: boolean
  onClose: () => void
  children: ReactNode
}

export function ModalDialog({
  open,
  title,
  subtitle,
  closeOnBackdrop = false,
  onClose,
  children,
}: ModalDialogProps) {
  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="ff-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (closeOnBackdrop && e.target === e.currentTarget) onClose()
      }}
    >
      <div className="ff-modal">
        <div className="ff-heading">
          <div>
            <h2>{title}</h2>
            {subtitle ? <span className="ff-muted">{subtitle}</span> : null}
          </div>
          <button type="button" className="ff-btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
