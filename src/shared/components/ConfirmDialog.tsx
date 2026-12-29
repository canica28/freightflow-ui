import { ModalDialog } from './ModalDialog'

export interface ConfirmDialogProps {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  confirming?: boolean
  onCancel: () => void
  onConfirm: () => void
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  confirming = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <ModalDialog open={open} title={title} onClose={onCancel}>
      <p style={{ margin: '0 0 20px', lineHeight: 1.5 }}>{message}</p>
      <div className="ff-actions">
        <button
          type="button"
          className="ff-btn-secondary"
          disabled={confirming}
          onClick={onCancel}
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          className="ff-btn-danger"
          disabled={confirming}
          onClick={onConfirm}
        >
          {confirming ? 'Deleting…' : confirmLabel}
        </button>
      </div>
    </ModalDialog>
  )
}
