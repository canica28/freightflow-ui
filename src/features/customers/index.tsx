import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../../shared/api'
import {
  Button,
  ConfirmDialog,
  DataTable,
  FormGrid,
  ModalDialog,
  Notice,
  PageHeader,
  Panel,
  Spinner,
  TextInput,
} from '../../shared/components'
import type { DataTableColumn } from '../../shared/components'
import type { Customer } from '../../shared/types'
import { formatContactNumber, validateContactNumber } from '../../shared/utils'
import {
  createCustomer,
  deleteCustomer,
  listCustomers,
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

function toFormState(customer?: Customer): CustomerPayload {
  if (!customer) return { ...EMPTY_FORM }
  return {
    name: customer.name ?? '',
    contact: customer.contact ?? '',
    phone: formatContactNumber(customer.phone),
    email: customer.email ?? '',
    city: customer.city ?? '',
    terms: customer.terms ?? 'Net 30',
  }
}

export function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Customer | null>(null)
  const [form, setForm] = useState<CustomerPayload>(() => toFormState())
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const fetchCustomers = useCallback(async (query: string) => {
    setLoading(true)
    setLoadError(null)
    try {
      const data = await listCustomers(query)
      setCustomers(data)
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Unable to load customers. Make sure freightflow-api is running.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchCustomers(search)
    }, 200)
    return () => window.clearTimeout(timer)
  }, [search, fetchCustomers])

  function openNewModal() {
    setEditing(null)
    setForm(toFormState())
    setFieldErrors({})
    setSubmitError(null)
    setConfirmDelete(false)
    setModalOpen(true)
  }

  function openEditModal(customer: Customer) {
    setEditing(customer)
    setForm(toFormState(customer))
    setFieldErrors({})
    setSubmitError(null)
    setConfirmDelete(false)
    setModalOpen(true)
  }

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
      if (editing) {
        const updated = await updateCustomer(editing.id, form)
        setCustomers((prev) =>
          prev
            .map((c) => (c.id === updated.id ? updated : c))
            .sort((a, b) => a.name.localeCompare(b.name)),
        )
      } else {
        const created = await createCustomer(form)
        setCustomers((prev) =>
          [...prev, created].sort((a, b) => a.name.localeCompare(b.name)),
        )
      }
      setModalOpen(false)
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitError(err.message)
        if (err.fieldErrors) setFieldErrors(err.fieldErrors)
      } else {
        setSubmitError('Failed to save customer.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  async function handleConfirmDelete() {
    if (!editing) return
    setSubmitting(true)
    setSubmitError(null)
    try {
      await deleteCustomer(editing.id)
      setCustomers((prev) => prev.filter((c) => c.id !== editing.id))
      setConfirmDelete(false)
      setModalOpen(false)
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Failed to delete customer.',
      )
      setConfirmDelete(false)
    } finally {
      setSubmitting(false)
    }
  }

  const columns: DataTableColumn<Customer>[] = [
    {
      key: 'name',
      header: 'Company',
      className: 'ff-link',
      render: (c) => (
        <Link
          to={`/customers/${c.id}`}
          className="ff-link"
          style={{ textDecoration: 'none' }}
          onClick={(e) => e.stopPropagation()}
        >
          {c.name}
        </Link>
      ),
    },
    {
      key: 'contact',
      header: 'Contact',
      render: (c) => c.contact || '—',
    },
    {
      key: 'phone',
      header: 'Contact number',
      render: (c) => formatContactNumber(c.phone) || '—',
    },
    {
      key: 'email',
      header: 'Email',
      render: (c) => c.email || '—',
    },
    {
      key: 'city',
      header: 'City',
      render: (c) => c.city || '—',
    },
    {
      key: 'terms',
      header: 'Payment terms',
      render: (c) => c.terms || 'Net 30',
    },
  ]

  return (
    <div>
      <PageHeader
        title="Customers"
        subtitle="Manage your business directory."
        action={<Button onClick={openNewModal}>+ Add customer</Button>}
      />

      <div className="ff-toolbar">
        <input
          className="ff-input"
          type="search"
          placeholder="Search company, contact, email or city"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search customers"
        />
      </div>

      {loadError ? (
        <Notice>
          <span>{loadError} </span>
          <button
            type="button"
            className="ff-btn-secondary"
            onClick={() => void fetchCustomers(search)}
          >
            Retry
          </button>
        </Notice>
      ) : null}

      <Panel
        title={
          loading
            ? 'Customers'
            : `${customers.length} ${customers.length === 1 ? 'customer' : 'customers'}`
        }
        action={loading ? <Spinner /> : undefined}
      >
        <DataTable
          columns={columns}
          data={customers}
          getRowKey={(c) => c.id}
          onRowClick={openEditModal}
          emptyMessage={
            loading
              ? 'Loading customers…'
              : search.trim()
                ? 'No customers match your search.'
                : 'No customers yet. Click "+ Add customer" to create one.'
          }
        />
      </Panel>

      <ModalDialog
        open={modalOpen}
        title={editing ? `Edit ${editing.name}` : 'New customer'}
        subtitle="Business directory"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={(e) => void handleSubmit(e)}>
          {submitError ? (
            <div className="ff-field-error" style={{ marginBottom: 14 }}>
              {submitError}
            </div>
          ) : null}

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
                if (fieldErrors.phone) {
                  setFieldErrors((prev) => ({ ...prev, phone: '' }))
                }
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
              {editing ? (
                <button
                  type="button"
                  className="ff-btn-danger"
                  disabled={submitting}
                  onClick={() => setConfirmDelete(true)}
                >
                  Delete customer
                </button>
              ) : null}
            </div>
            <div className="ff-actions" style={{ marginTop: 0 }}>
              <button
                type="button"
                className="ff-btn-secondary"
                disabled={submitting}
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </button>
              <button type="submit" className="ff-btn-primary" disabled={submitting}>
                {submitting ? 'Saving…' : 'Save customer'}
              </button>
            </div>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={confirmDelete && Boolean(editing)}
        title="Delete customer"
        message={`Are you sure you want to delete "${editing?.name ?? ''}"? This action cannot be undone.`}
        confirmLabel="Confirm delete"
        confirming={submitting}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  )
}
