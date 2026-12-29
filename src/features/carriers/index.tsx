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
  SelectInput,
  Spinner,
  StatusTag,
  TextInput,
} from '../../shared/components'
import type { DataTableColumn, SelectOption } from '../../shared/components'
import { EQUIPMENT_TYPES } from '../../shared/types'
import type { Carrier, EquipmentType } from '../../shared/types'
import { formatContactNumber, validateContactNumber } from '../../shared/utils'
import {
  createCarrier,
  deleteCarrier,
  listCarriers,
  updateCarrier,
} from './carriersApi'
import type { CarrierPayload } from './carriersApi'

interface CarrierFormState {
  name: string
  contact: string
  email: string
  phone: string
  equipment: EquipmentType
  expiry: string
  active: 'active' | 'inactive'
}

const EMPTY_FORM: CarrierFormState = {
  name: '',
  contact: '',
  email: '',
  phone: '',
  equipment: 'Dry Van',
  expiry: '',
  active: 'active',
}

const EQUIPMENT_OPTIONS: SelectOption[] = EQUIPMENT_TYPES.map((e) => ({
  value: e,
  label: e,
}))

const STATUS_OPTIONS: SelectOption[] = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
]

function toFormState(carrier?: Carrier): CarrierFormState {
  if (!carrier) return { ...EMPTY_FORM }
  return {
    name: carrier.name ?? '',
    contact: carrier.contact ?? '',
    email: carrier.email ?? '',
    phone: formatContactNumber(carrier.phone),
    equipment: carrier.equipment ?? 'Dry Van',
    expiry: carrier.expiry ?? '',
    active: carrier.active === false ? 'inactive' : 'active',
  }
}

export function CarriersPage() {
  const [carriers, setCarriers] = useState<Carrier[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Carrier | null>(null)
  const [form, setForm] = useState<CarrierFormState>(() => toFormState())
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const fetchCarriers = useCallback(async (query: string) => {
    setLoading(true)
    setLoadError(null)
    try {
      const data = await listCarriers(query)
      setCarriers(data)
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Unable to load carriers. Make sure freightflow-api is running.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchCarriers(search)
    }, 200)
    return () => window.clearTimeout(timer)
  }, [search, fetchCarriers])

  function openNewModal() {
    setEditing(null)
    setForm(toFormState())
    setFieldErrors({})
    setSubmitError(null)
    setConfirmDelete(false)
    setModalOpen(true)
  }

  function openEditModal(carrier: Carrier) {
    setEditing(carrier)
    setForm(toFormState(carrier))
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

    const payload: CarrierPayload = {
      name: form.name,
      contact: form.contact,
      email: form.email,
      phone: form.phone,
      equipment: form.equipment,
      expiry: form.expiry.trim() ? form.expiry.trim() : null,
      active: form.active === 'active',
    }

    try {
      if (editing) {
        const updated = await updateCarrier(editing.id, payload)
        setCarriers((prev) =>
          prev
            .map((c) => (c.id === updated.id ? updated : c))
            .sort((a, b) => a.name.localeCompare(b.name)),
        )
      } else {
        const created = await createCarrier(payload)
        setCarriers((prev) =>
          [...prev, created].sort((a, b) => a.name.localeCompare(b.name)),
        )
      }
      setModalOpen(false)
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitError(err.message)
        if (err.fieldErrors) setFieldErrors(err.fieldErrors)
      } else {
        setSubmitError('Failed to save carrier.')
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
      await deleteCarrier(editing.id)
      setCarriers((prev) => prev.filter((c) => c.id !== editing.id))
      setConfirmDelete(false)
      setModalOpen(false)
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Failed to delete carrier.',
      )
      setConfirmDelete(false)
    } finally {
      setSubmitting(false)
    }
  }

  const columns: DataTableColumn<Carrier>[] = [
    {
      key: 'name',
      header: 'Company',
      className: 'ff-link',
      render: (c) => (
        <Link
          to={`/carriers/${c.id}`}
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
      key: 'email',
      header: 'Email',
      render: (c) => c.email || '—',
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (c) => formatContactNumber(c.phone) || '—',
    },
    {
      key: 'equipment',
      header: 'Equipment',
      render: (c) => c.equipment || '—',
    },
    {
      key: 'expiry',
      header: 'Insurance expiry',
      render: (c) => c.expiry || '—',
    },
    {
      key: 'status',
      header: 'Status',
      render: (c) => <StatusTag status={c.active === false ? 'Inactive' : 'Active'} />,
    },
  ]

  return (
    <div>
      <PageHeader
        title="Carriers"
        subtitle="Manage your business directory."
        action={<Button onClick={openNewModal}>+ Add carrier</Button>}
      />

      <div className="ff-toolbar">
        <input
          className="ff-input"
          type="search"
          placeholder="Search company, contact, email, phone or equipment"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search carriers"
        />
      </div>

      {loadError ? (
        <Notice>
          <span>{loadError} </span>
          <button
            type="button"
            className="ff-btn-secondary"
            onClick={() => void fetchCarriers(search)}
          >
            Retry
          </button>
        </Notice>
      ) : null}

      <Panel
        title={
          loading
            ? 'Carriers'
            : `${carriers.length} ${carriers.length === 1 ? 'carrier' : 'carriers'}`
        }
        action={loading ? <Spinner /> : undefined}
      >
        <DataTable
          columns={columns}
          data={carriers}
          getRowKey={(c) => c.id}
          onRowClick={openEditModal}
          emptyMessage={
            loading
              ? 'Loading carriers…'
              : search.trim()
                ? 'No carriers match your search.'
                : 'No carriers yet. Click "+ Add carrier" to create one.'
          }
        />
      </Panel>

      <ModalDialog
        open={modalOpen}
        title={editing ? `Edit ${editing.name}` : 'New carrier'}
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
              label="Legal company name"
              required
              value={form.name}
              error={fieldErrors.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
            <TextInput
              label="Dispatch contact"
              required
              value={form.contact}
              error={fieldErrors.contact}
              onChange={(e) => setForm((f) => ({ ...f, contact: e.target.value }))}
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
              label="Phone"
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
            <SelectInput
              label="Equipment"
              required
              options={EQUIPMENT_OPTIONS}
              value={form.equipment}
              error={fieldErrors.equipment}
              onChange={(e) =>
                setForm((f) => ({ ...f, equipment: e.target.value as EquipmentType }))
              }
            />
            <TextInput
              label="Insurance expiry"
              type="date"
              value={form.expiry}
              error={fieldErrors.expiry}
              onChange={(e) => setForm((f) => ({ ...f, expiry: e.target.value }))}
            />
            <SelectInput
              label="Status"
              required
              options={STATUS_OPTIONS}
              value={form.active}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  active: e.target.value as 'active' | 'inactive',
                }))
              }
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
                  Delete carrier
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
                {submitting ? 'Saving…' : 'Save carrier'}
              </button>
            </div>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={confirmDelete && Boolean(editing)}
        title="Delete carrier"
        message={`Are you sure you want to delete "${editing?.name ?? ''}"? This action cannot be undone.`}
        confirmLabel="Confirm delete"
        confirming={submitting}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  )
}
