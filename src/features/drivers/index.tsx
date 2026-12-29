import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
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
  TextInput,
} from '../../shared/components'
import type { DataTableColumn, SelectOption } from '../../shared/components'
import type { Carrier, Driver } from '../../shared/types'
import { formatContactNumber, validateContactNumber } from '../../shared/utils'
import {
  createDriver,
  deleteDriver,
  listDriverCarriers,
  listDrivers,
  updateDriver,
} from './driversApi'
import type { DriverPayload } from './driversApi'

interface DriverFormState {
  name: string
  carrierId: string
  phone: string
}

const EMPTY_FORM: DriverFormState = {
  name: '',
  carrierId: '',
  phone: '',
}

function toFormState(driver?: Driver): DriverFormState {
  if (!driver) return { ...EMPTY_FORM }
  return {
    name: driver.name ?? '',
    carrierId: driver.carrierId ?? '',
    phone: formatContactNumber(driver.phone),
  }
}

export function DriversPage() {
  const [drivers, setDrivers] = useState<Driver[]>([])
  const [carriers, setCarriers] = useState<Carrier[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Driver | null>(null)
  const [form, setForm] = useState<DriverFormState>(() => toFormState())
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const fetchDrivers = useCallback(async (query: string) => {
    setLoading(true)
    setLoadError(null)
    try {
      const data = await listDrivers(query)
      setDrivers(data)
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Unable to load drivers. Make sure freightflow-api is running.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void listDriverCarriers()
      .then(setCarriers)
      .catch(() => {
        // carriers dropdown will stay empty if API is down; main error notice handles it
      })
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchDrivers(search)
    }, 200)
    return () => window.clearTimeout(timer)
  }, [search, fetchDrivers])

  function openNewModal() {
    setEditing(null)
    setForm(toFormState())
    setFieldErrors({})
    setSubmitError(null)
    setConfirmDelete(false)
    setModalOpen(true)
  }

  function openEditModal(driver: Driver) {
    setEditing(driver)
    setForm(toFormState(driver))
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

    const payload: DriverPayload = {
      name: form.name,
      carrierId: form.carrierId ? form.carrierId : null,
      phone: form.phone,
    }

    try {
      if (editing) {
        const updated = await updateDriver(editing.id, payload)
        setDrivers((prev) =>
          prev
            .map((d) => (d.id === updated.id ? updated : d))
            .sort((a, b) => a.name.localeCompare(b.name)),
        )
      } else {
        const created = await createDriver(payload)
        setDrivers((prev) =>
          [...prev, created].sort((a, b) => a.name.localeCompare(b.name)),
        )
      }
      setModalOpen(false)
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitError(err.message)
        if (err.fieldErrors) setFieldErrors(err.fieldErrors)
      } else {
        setSubmitError('Failed to save driver.')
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
      await deleteDriver(editing.id)
      setDrivers((prev) => prev.filter((d) => d.id !== editing.id))
      setConfirmDelete(false)
      setModalOpen(false)
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Failed to delete driver.',
      )
      setConfirmDelete(false)
    } finally {
      setSubmitting(false)
    }
  }

  const carrierOptions: SelectOption[] = carriers.map((c) => ({
    value: c.id,
    label: c.name,
  }))

  const columns: DataTableColumn<Driver>[] = [
    {
      key: 'name',
      header: 'Driver',
      className: 'ff-link',
      render: (d) => d.name,
    },
    {
      key: 'carrier',
      header: 'Carrier',
      render: (d) => d.carrier || 'Unassigned',
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (d) => formatContactNumber(d.phone) || '—',
    },
  ]

  return (
    <div>
      <PageHeader
        title="Drivers"
        subtitle="Manage your business directory."
        action={<Button onClick={openNewModal}>+ Add driver</Button>}
      />

      <div className="ff-toolbar">
        <input
          className="ff-input"
          type="search"
          placeholder="Search driver, carrier or phone"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search drivers"
        />
      </div>

      {loadError ? (
        <Notice>
          <span>{loadError} </span>
          <button
            type="button"
            className="ff-btn-secondary"
            onClick={() => void fetchDrivers(search)}
          >
            Retry
          </button>
        </Notice>
      ) : null}

      <Panel
        title={
          loading
            ? 'Drivers'
            : `${drivers.length} ${drivers.length === 1 ? 'driver' : 'drivers'}`
        }
        action={loading ? <Spinner /> : undefined}
      >
        <DataTable
          columns={columns}
          data={drivers}
          getRowKey={(d) => d.id}
          onRowClick={openEditModal}
          emptyMessage={
            loading
              ? 'Loading drivers…'
              : search.trim()
                ? 'No drivers match your search.'
                : 'No drivers yet. Click "+ Add driver" to create one.'
          }
        />
      </Panel>

      <ModalDialog
        open={modalOpen}
        title={editing ? `Edit ${editing.name}` : 'New driver'}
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
              label="Driver name"
              required
              value={form.name}
              error={fieldErrors.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
            <SelectInput
              label="Carrier"
              required
              placeholder="Select carrier"
              options={carrierOptions}
              value={form.carrierId}
              error={fieldErrors.carrierId}
              onChange={(e) => setForm((f) => ({ ...f, carrierId: e.target.value }))}
            />
            <TextInput
              label="Phone"
              type="tel"
              placeholder="(416) 555-0103"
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
                  Delete driver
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
                {submitting ? 'Saving…' : 'Save driver'}
              </button>
            </div>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={confirmDelete && Boolean(editing)}
        title="Delete driver"
        message={`Are you sure you want to delete "${editing?.name ?? ''}"? This action cannot be undone.`}
        confirmLabel="Confirm delete"
        confirming={submitting}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  )
}
