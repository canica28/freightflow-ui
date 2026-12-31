import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ApiError } from '../../shared/api'
import {
  ConfirmDialog,
  FormGrid,
  Notice,
  PageHeader,
  Panel,
  Spinner,
  TextInput,
} from '../../shared/components'
import { formatContactNumber, validateContactNumber } from '../../shared/utils'
import {
  createCustomer,
  deleteCustomer,
  getCustomer,
  updateCustomer,
} from './customersApi'
import type { CustomerPayload } from './customersApi'

const EMPTY_FORM: CustomerPayload = {
  name: '',
  contact: '',
  phone: '',
  email: '',
  city: '',
  terms: 'Net 30',
}

export function CustomerFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  const navigate = useNavigate()

  const [form, setForm] = useState<CustomerPayload>(() => ({ ...EMPTY_FORM }))
  const [loading, setLoading] = useState(isEdit)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    getCustomer(id)
      .then((c) => {
        if (cancelled) return
        setForm({
          name: c.name ?? '',
          contact: c.contact ?? '',
          phone: formatContactNumber(c.phone),
          email: c.email ?? '',
          city: c.city ?? '',
          terms: c.terms ?? 'Net 30',
        })
      })
      .catch((err) => {
        if (!cancelled) {
          setSubmitError(err instanceof Error ? err.message : 'Unable to load account.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setFieldErrors({})
    setSubmitError(null)

    const phoneError = validateContactNumber(form.phone)
    if (phoneError) {
      setFieldErrors({ phone: phoneError })
      return
    }

    setSubmitting(true)
    try {
      const saved = id
        ? await updateCustomer(id, form)
        : await createCustomer(form)
      navigate(`/customers/${saved.id}`)
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitError(err.message)
        if (err.fieldErrors) setFieldErrors(err.fieldErrors)
      } else {
        setSubmitError('Failed to save account.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  async function handleConfirmDelete() {
    if (!id) return
    setSubmitting(true)
    try {
      await deleteCustomer(id)
      navigate('/customers')
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to delete account.')
      setConfirmDelete(false)
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="ff-panel" style={{ padding: 24 }}>
        <Spinner />
      </div>
    )
  }

  return (
    <div className="ff-form-page">
      <div style={{ marginBottom: 10 }}>
        <Link to={id ? `/customers/${id}` : '/customers'} className="ff-link" style={{ fontSize: 13 }}>
          ← {id ? 'Back to Account' : 'All Accounts'}
        </Link>
      </div>

      <PageHeader
        title={isEdit ? `Edit Account — ${form.name || ''}` : 'New Account'}
        subtitle="Customer business directory record"
      />

      {submitError ? <Notice>{submitError}</Notice> : null}

      <Panel title="Account Details">
        <form onSubmit={(e) => void handleSubmit(e)} style={{ padding: 20 }}>
          <FormGrid>
            <TextInput
              label="Company name"
              required
              value={form.name}
              error={fieldErrors.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
            <TextInput
              label="Contact"
              required
              value={form.contact}
              error={fieldErrors.contact}
              onChange={(e) => setForm((f) => ({ ...f, contact: e.target.value }))}
            />
            <TextInput
              label="Contact number"
              type="tel"
              placeholder="(416) 555-0101"
              required
              value={form.phone}
              error={fieldErrors.phone}
              onBlur={() =>
                setForm((f) => ({ ...f, phone: formatContactNumber(f.phone) }))
              }
              onChange={(e) => {
                setForm((f) => ({ ...f, phone: e.target.value }))
                if (fieldErrors.phone) setFieldErrors((p) => ({ ...p, phone: '' }))
              }}
            />
            <TextInput
              label="Email"
              type="email"
              required
              value={form.email}
              error={fieldErrors.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
            <TextInput
              label="City"
              required
              value={form.city}
              error={fieldErrors.city}
              onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
            />
            <TextInput
              label="Payment terms"
              required
              value={form.terms}
              error={fieldErrors.terms}
              onChange={(e) => setForm((f) => ({ ...f, terms: e.target.value }))}
            />
          </FormGrid>

          <div className="ff-actions-split">
            <div>
              {isEdit ? (
                <button
                  type="button"
                  className="ff-btn-danger"
                  disabled={submitting}
                  onClick={() => setConfirmDelete(true)}
                >
                  Delete account
                </button>
              ) : null}
            </div>
            <div className="ff-actions" style={{ marginTop: 0 }}>
              <button
                type="button"
                className="ff-btn-secondary"
                disabled={submitting}
                onClick={() => navigate(id ? `/customers/${id}` : '/customers')}
              >
                Cancel
              </button>
              <button type="submit" className="ff-btn-primary" disabled={submitting}>
                {submitting ? 'Saving…' : 'Save account'}
              </button>
            </div>
          </div>
        </form>
      </Panel>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete account"
        message={`Are you sure you want to delete "${form.name}"? This action cannot be undone.`}
        confirmLabel="Confirm delete"
        confirming={submitting}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  )
}
