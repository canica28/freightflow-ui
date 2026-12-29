import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'

export interface SelectOption {
  value: string
  label: string
}

export function FormGrid({ children }: { children: ReactNode }) {
  return <div className="ff-formgrid">{children}</div>
}

export function FormSection({ title }: { title: string }) {
  return <h3 className="ff-form-section">{title}</h3>
}

export interface FormFieldProps {
  label: string
  htmlFor?: string
  error?: string
  children: ReactNode
}

export function FormField({ label, htmlFor, error, children }: FormFieldProps) {
  return (
    <label className="ff-field" htmlFor={htmlFor}>
      <span>{label}</span>
      {children}
      {error ? <span className="ff-field-error">{error}</span> : null}
    </label>
  )
}

export interface TextInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className'> {
  label: string
  error?: string
}

export function TextInput({ label, error, id, ...props }: TextInputProps) {
  return (
    <FormField label={label} htmlFor={id} error={error}>
      <input
        id={id}
        className={error ? 'ff-input ff-input-error' : 'ff-input'}
        {...props}
      />
    </FormField>
  )
}

export interface TextAreaFieldProps
  extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'className'> {
  label: string
  error?: string
}

export function TextAreaField({ label, error, id, ...props }: TextAreaFieldProps) {
  return (
    <FormField label={label} htmlFor={id} error={error}>
      <textarea
        id={id}
        className={error ? 'ff-textarea ff-input-error' : 'ff-textarea'}
        {...props}
      />
    </FormField>
  )
}

export interface SelectInputProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'className'> {
  label: string
  options: SelectOption[]
  placeholder?: string
  error?: string
}

export function SelectInput({
  label,
  options,
  placeholder,
  error,
  id,
  ...props
}: SelectInputProps) {
  return (
    <FormField label={label} htmlFor={id} error={error}>
      <select
        id={id}
        className={error ? 'ff-select ff-input-error' : 'ff-select'}
        {...props}
      >
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </FormField>
  )
}

export interface CheckboxFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'className'> {
  label: string
}

export function CheckboxField({ label, id, ...props }: CheckboxFieldProps) {
  return (
    <label className="ff-checkbox-field" htmlFor={id}>
      <input id={id} type="checkbox" {...props} />
      <span>{label}</span>
    </label>
  )
}

export function FormActions({
  onCancel,
  cancelLabel = 'Cancel',
  submitLabel = 'Save',
  submitting = false,
}: {
  onCancel?: () => void
  cancelLabel?: string
  submitLabel?: string
  submitting?: boolean
}) {
  return (
    <div className="ff-actions">
      {onCancel ? (
        <button type="button" className="ff-btn-secondary" onClick={onCancel}>
          {cancelLabel}
        </button>
      ) : null}
      <button type="submit" className="ff-btn-primary" disabled={submitting}>
        {submitLabel}
      </button>
    </div>
  )
}

export function MarginSummary({ label, value }: { label: string; value: string }) {
  return (
    <div className="ff-margin">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}
