import type { ButtonHTMLAttributes, ReactNode } from 'react'

export { DataTable } from './DataTable'
export type { DataTableColumn, DataTableProps } from './DataTable'
export {
  CheckboxField,
  FormActions,
  FormField,
  FormGrid,
  FormSection,
  MarginSummary,
  SelectInput,
  TextAreaField,
  TextInput,
} from './FormComponents'
export type {
  CheckboxFieldProps,
  FormFieldProps,
  SelectInputProps,
  SelectOption,
  TextAreaFieldProps,
  TextInputProps,
} from './FormComponents'
export { AddressAutocompleteInput } from './AddressAutocompleteInput'
export type { AddressAutocompleteInputProps } from './AddressAutocompleteInput'
export { ConfirmDialog } from './ConfirmDialog'
export type { ConfirmDialogProps } from './ConfirmDialog'
export {
  ChevronPath,
  CollapsibleSection,
  RecordHeader,
  TabBar,
} from './LightningPrimitives'
export type { HighlightItem, TabItem } from './LightningPrimitives'
export { ModalDialog } from './ModalDialog'
export type { ModalDialogProps } from './ModalDialog'
export { ScheduleRow } from './ScheduleRow'
export type { ScheduleRowProps } from './ScheduleRow'
export { StatusTag } from './StatusTag'

export function Spinner() {
  return <span className="ff-muted">Loading…</span>
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string
  subtitle?: string
  action?: ReactNode
}) {
  return (
    <div className="ff-heading">
      <div>
        <h2>{title}</h2>
        {subtitle ? <div className="ff-muted">{subtitle}</div> : null}
      </div>
      {action ?? null}
    </div>
  )
}

export function Panel({
  title,
  action,
  children,
}: {
  title: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="ff-panel">
      <div className="ff-panel-head">
        <h3>{title}</h3>
        {action ?? null}
      </div>
      {children}
    </section>
  )
}

export function MetricCard({
  label,
  value,
  subtitle,
}: {
  label: string
  value: string | number
  subtitle?: string
}) {
  return (
    <div className="ff-metric">
      <div className="ff-muted">{label}</div>
      <strong>{value}</strong>
      {subtitle ? <div className="ff-muted">{subtitle}</div> : null}
    </div>
  )
}

export function Button({
  variant = 'primary',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' }) {
  return (
    <button
      type={props.type ?? 'button'}
      className={variant === 'primary' ? 'ff-btn-primary' : 'ff-btn-secondary'}
      {...props}
    />
  )
}

export function Notice({ children }: { children: ReactNode }) {
  return <div className="ff-notice">{children}</div>
}
