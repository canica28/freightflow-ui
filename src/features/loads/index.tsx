import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../../shared/api'
import {
  AddressAutocompleteInput,
  Button,
  CheckboxField,
  ConfirmDialog,
  DataTable,
  FormGrid,
  FormSection,
  MarginSummary,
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
import { EQUIPMENT_TYPES, LOAD_STATUSES } from '../../shared/types'
import type { Carrier, Customer, Driver, EquipmentType, Load, LoadStatus } from '../../shared/types'
import { calculateLoadMargin, formatCurrency } from '../../shared/utils'
import {
  assignCarrier,
  createLoad,
  deleteLoad,
  listLoadCarriers,
  listLoadCustomers,
  listLoadDrivers,
  listLoads,
  updateLoad,
} from './loadsApi'
import type { AssignCarrierPayload, LoadPayload } from './loadsApi'

const CARRIER_REQUIRED_STATUSES: LoadStatus[] = [
  'Carrier assigned',
  'Dispatched',
  'Picked up',
  'In transit',
  'Delivered',
]

const EQUIPMENT_OPTIONS: SelectOption[] = EQUIPMENT_TYPES.map((e) => ({
  value: e,
  label: e,
}))

const STATUS_OPTIONS: SelectOption[] = LOAD_STATUSES.map((s) => ({
  value: s,
  label: s,
}))

interface LoadFormState {
  customerId: string
  reference: string
  origin: string
  destination: string
  pickup: string
  delivery: string
  equipment: EquipmentType
  commodity: string
  weight: string
  carrierId: string
  driverId: string
  status: LoadStatus
  revenue: string
  cost: string
  extra: string
  pod: boolean
}

function toFormState(load?: Load): LoadFormState {
  if (!load) {
    return {
      customerId: '',
      reference: '',
      origin: '',
      destination: '',
      pickup: '',
      delivery: '',
      equipment: 'Dry Van',
      commodity: '',
      weight: '0',
      carrierId: '',
      driverId: '',
      status: 'Draft',
      revenue: '0',
      cost: '0',
      extra: '0',
      pod: false,
    }
  }
  return {
    customerId: load.customerId ?? '',
    reference: load.reference ?? '',
    origin: load.origin ?? '',
    destination: load.destination ?? '',
    pickup: load.pickup ?? '',
    delivery: load.delivery ?? '',
    equipment: load.equipment ?? 'Dry Van',
    commodity: load.commodity ?? '',
    weight: String(load.weight ?? 0),
    carrierId: load.carrierId ?? '',
    driverId: load.driverId ?? '',
    status: load.status ?? 'Draft',
    revenue: String(load.revenue ?? 0),
    cost: String(load.cost ?? 0),
    extra: String(load.extra ?? 0),
    pod: Boolean(load.pod),
  }
}

export function LoadsPage() {
  const [loads, setLoads] = useState<Load[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [carriers, setCarriers] = useState<Carrier[]>([])
  const [drivers, setDrivers] = useState<Driver[]>([])

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All statuses')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Load | null>(null)
  const [form, setForm] = useState<LoadFormState>(() => toFormState())
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const [assigningLoad, setAssigningLoad] = useState<Load | null>(null)
  const [assignForm, setAssignForm] = useState({
    carrierId: '',
    driverId: '',
    cost: '0',
    extra: '0',
  })
  const [assignError, setAssignError] = useState<string | null>(null)
  const [assigning, setAssigning] = useState(false)

  const fetchLoads = useCallback(async (query: string, status: string) => {
    setLoading(true)
    setLoadError(null)
    try {
      const data = await listLoads(query, status)
      setLoads(data)
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Unable to load freight orders. Make sure freightflow-api is running.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void Promise.all([
      listLoadCustomers().then(setCustomers).catch(() => {}),
      listLoadCarriers().then(setCarriers).catch(() => {}),
      listLoadDrivers().then(setDrivers).catch(() => {}),
    ])
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchLoads(search, statusFilter)
    }, 200)
    return () => window.clearTimeout(timer)
  }, [search, statusFilter, fetchLoads])

  function openNewModal() {
    setEditing(null)
    setForm(toFormState())
    setFieldErrors({})
    setSubmitError(null)
    setConfirmDelete(false)
    setModalOpen(true)
  }

  function openEditModal(load: Load) {
    setEditing(load)
    setForm(toFormState(load))
    setFieldErrors({})
    setSubmitError(null)
    setConfirmDelete(false)
    setModalOpen(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setFieldErrors({})
    setSubmitError(null)

    if (form.delivery && form.pickup && form.delivery < form.pickup) {
      setSubmitError('Delivery date must be on or after pickup date.')
      return
    }
    if (CARRIER_REQUIRED_STATUSES.includes(form.status) && !form.carrierId) {
      setSubmitError('Assign a carrier before selecting this status.')
      return
    }
    if (form.pod && form.status !== 'Delivered') {
      setSubmitError('POD can be recorded for delivered loads only.')
      return
    }

    const payload: LoadPayload = {
      customerId: form.customerId,
      reference: form.reference.trim() ? form.reference.trim() : null,
      origin: form.origin.trim(),
      destination: form.destination.trim(),
      pickup: form.pickup,
      delivery: form.delivery,
      equipment: form.equipment,
      commodity: form.commodity.trim(),
      weight: Number(form.weight || 0),
      carrierId: form.carrierId ? form.carrierId : null,
      driverId: form.driverId ? form.driverId : null,
      status: form.status,
      revenue: Number(form.revenue || 0),
      cost: Number(form.cost || 0),
      extra: Number(form.extra || 0),
      pod: form.pod,
    }

    setSubmitting(true)
    try {
      if (editing) {
        const updated = await updateLoad(editing.id, payload)
        setLoads((prev) => prev.map((l) => (l.id === updated.id ? updated : l)))
      } else {
        const created = await createLoad(payload)
        setLoads((prev) => [created, ...prev])
      }
      setModalOpen(false)
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitError(err.message)
        if (err.fieldErrors) setFieldErrors(err.fieldErrors)
      } else {
        setSubmitError('Failed to save load.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  function openAssignModal(load: Load) {
    setAssigningLoad(load)
    setAssignForm({
      carrierId: load.carrierId ?? '',
      driverId: load.driverId ?? '',
      cost: String(load.cost ?? 0),
      extra: String(load.extra ?? 0),
    })
    setAssignError(null)
  }

  async function handleAssignSubmit(e: FormEvent) {
    e.preventDefault()
    if (!assigningLoad) return
    setAssignError(null)

    const payload: AssignCarrierPayload = {
      carrierId: assignForm.carrierId,
      driverId: assignForm.driverId ? assignForm.driverId : null,
      cost: Number(assignForm.cost || 0),
      extra: Number(assignForm.extra || 0),
    }

    setAssigning(true)
    try {
      const updated = await assignCarrier(assigningLoad.id, payload)
      setLoads((prev) => prev.map((l) => (l.id === updated.id ? updated : l)))
      setAssigningLoad(null)
    } catch (err) {
      setAssignError(
        err instanceof ApiError ? err.message : 'Failed to assign carrier.',
      )
    } finally {
      setAssigning(false)
    }
  }

  async function handleConfirmDelete() {
    if (!editing) return
    setSubmitting(true)
    setSubmitError(null)
    try {
      await deleteLoad(editing.id)
      setLoads((prev) => prev.filter((l) => l.id !== editing.id))
      setConfirmDelete(false)
      setModalOpen(false)
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to delete load.')
      setConfirmDelete(false)
    } finally {
      setSubmitting(false)
    }
  }

  const customerOptions: SelectOption[] = customers.map((c) => ({
    value: c.id,
    label: c.name,
  }))
  const activeCarrierOptions: SelectOption[] = carriers
    .filter((c) => c.active !== false)
    .map((c) => ({ value: c.id, label: c.name }))
  const carrierOptions: SelectOption[] = carriers
    .filter((c) => c.active !== false || (editing && c.id === editing.carrierId))
    .map((c) => ({
      value: c.id,
      label: c.active === false ? `${c.name} (Inactive)` : c.name,
    }))
  const driverOptions: SelectOption[] = drivers
    .filter((d) => d.carrierId === form.carrierId)
    .map((d) => ({ value: d.id, label: d.name }))
  const assignDriverOptions: SelectOption[] = drivers
    .filter((d) => d.carrierId === assignForm.carrierId)
    .map((d) => ({ value: d.id, label: d.name }))
  const assignLiveMargin = assigningLoad
    ? formatCurrency(
        Number(assigningLoad.revenue || 0) -
          Number(assignForm.cost || 0) -
          Number(assignForm.extra || 0),
      )
    : '—'

  const liveMarginValue = form.carrierId
    ? formatCurrency(Number(form.revenue || 0) - Number(form.cost || 0) - Number(form.extra || 0))
    : 'Pending carrier assignment'

  const columns: DataTableColumn<Load>[] = [
    {
      key: 'id',
      header: 'Load ID',
      className: 'ff-link',
      render: (l) => (
        <Link
          to={`/loads/${l.id}`}
          className="ff-link"
          style={{ textDecoration: 'none' }}
          onClick={(e) => e.stopPropagation()}
        >
          {l.loadNumber || l.id}
        </Link>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (l) => l.customer,
    },
    {
      key: 'route',
      header: 'Pickup → Delivery',
      render: (l) => (
        <>
          {l.origin || '—'}
          <br />
          <span className="ff-muted">→ {l.destination || '—'}</span>
        </>
      ),
    },
    {
      key: 'carrier',
      header: 'Carrier',
      render: (l) =>
        l.carrier ? (
          l.carrier
        ) : l.status !== 'Cancelled' && l.status !== 'Delivered' ? (
          <button
            type="button"
            className="ff-btn-secondary"
            style={{ padding: '5px 10px', fontSize: 12 }}
            onClick={(e) => {
              e.stopPropagation()
              openAssignModal(l)
            }}
          >
            Assign carrier
          </button>
        ) : (
          'Unassigned'
        ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (l) => <StatusTag status={l.status} />,
    },
    {
      key: 'revenue',
      header: 'Customer rate',
      render: (l) => formatCurrency(l.revenue),
    },
    {
      key: 'margin',
      header: 'Est. margin',
      render: (l) => {
        if (!l.carrierId) return '—'
        const margin = calculateLoadMargin(l)
        return (
          <span className={margin < 0 ? 'ff-bad' : 'ff-good'}>
            {formatCurrency(margin)}
          </span>
        )
      },
    },
  ]

  return (
    <div>
      <PageHeader
        title="Loads"
        subtitle="Create and manage freight orders."
        action={<Button onClick={openNewModal}>+ New load</Button>}
      />

      <div className="ff-toolbar">
        <input
          className="ff-input"
          type="search"
          placeholder="Search ID, customer, carrier or route"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search loads"
        />
        <select
          className="ff-select"
          style={{ width: 'auto', minWidth: 180 }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
        >
          <option value="All statuses">All statuses</option>
          {LOAD_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {loadError ? (
        <Notice>
          <span>{loadError} </span>
          <button
            type="button"
            className="ff-btn-secondary"
            onClick={() => void fetchLoads(search, statusFilter)}
          >
            Retry
          </button>
        </Notice>
      ) : null}

      <Panel
        title={loading ? 'Loads' : `${loads.length} ${loads.length === 1 ? 'record' : 'records'}`}
        action={loading ? <Spinner /> : undefined}
      >
        <DataTable
          columns={columns}
          data={loads}
          getRowKey={(l) => l.id}
          onRowClick={openEditModal}
          emptyMessage={
            loading
              ? 'Loading loads…'
              : search.trim() || statusFilter !== 'All statuses'
                ? 'No loads match your filters.'
                : 'No loads yet. Click "+ New load" to create one.'
          }
        />
      </Panel>

      <ModalDialog
        open={modalOpen}
        title={editing ? `Edit ${editing.loadNumber || editing.id}` : 'New load'}
        subtitle="Freight order and shipment details"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={(e) => void handleSubmit(e)}>
          {submitError ? (
            <div className="ff-field-error" style={{ marginBottom: 14 }}>
              {submitError}
            </div>
          ) : null}

          <FormSection title="Customer & reference" />
          <FormGrid>
            <SelectInput
              label="Customer"
              required
              placeholder="Select customer"
              options={customerOptions}
              value={form.customerId}
              error={fieldErrors.customerId}
              onChange={(e) => setForm((f) => ({ ...f, customerId: e.target.value }))}
            />
            <TextInput
              label="Customer reference"
              value={form.reference}
              error={fieldErrors.reference}
              onChange={(e) => setForm((f) => ({ ...f, reference: e.target.value }))}
            />
          </FormGrid>

          <FormSection title="Pickup & delivery" />
          <FormGrid>
            <AddressAutocompleteInput
              label="Pickup address / city"
              required
              value={form.origin}
              error={fieldErrors.origin}
              onChange={(val) => setForm((f) => ({ ...f, origin: val }))}
            />
            <AddressAutocompleteInput
              label="Delivery address / city"
              required
              value={form.destination}
              error={fieldErrors.destination}
              onChange={(val) => setForm((f) => ({ ...f, destination: val }))}
            />
            <TextInput
              label="Pickup date"
              type="date"
              required
              value={form.pickup}
              error={fieldErrors.pickup}
              onChange={(e) => setForm((f) => ({ ...f, pickup: e.target.value }))}
            />
            <TextInput
              label="Delivery date"
              type="date"
              required
              value={form.delivery}
              error={fieldErrors.delivery}
              onChange={(e) => setForm((f) => ({ ...f, delivery: e.target.value }))}
            />
          </FormGrid>

          <FormSection title="Freight & dispatch" />
          <FormGrid>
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
              label="Commodity"
              required
              value={form.commodity}
              error={fieldErrors.commodity}
              onChange={(e) => setForm((f) => ({ ...f, commodity: e.target.value }))}
            />
            <TextInput
              label="Weight (lbs)"
              type="number"
              min="0"
              step="0.01"
              required
              value={form.weight}
              error={fieldErrors.weight}
              onChange={(e) => setForm((f) => ({ ...f, weight: e.target.value }))}
            />
            <SelectInput
              label="Carrier"
              placeholder="Unassigned"
              options={carrierOptions}
              value={form.carrierId}
              error={fieldErrors.carrierId}
              onChange={(e) => {
                const nextCarrierId = e.target.value
                setForm((f) => ({
                  ...f,
                  carrierId: nextCarrierId,
                  driverId: drivers.some(
                    (d) => d.id === f.driverId && d.carrierId === nextCarrierId,
                  )
                    ? f.driverId
                    : '',
                }))
              }}
            />
            <SelectInput
              label="Driver"
              placeholder="Unassigned"
              options={driverOptions}
              value={form.driverId}
              error={fieldErrors.driverId}
              onChange={(e) => setForm((f) => ({ ...f, driverId: e.target.value }))}
            />
            <SelectInput
              label="Status"
              required
              options={STATUS_OPTIONS}
              value={form.status}
              error={fieldErrors.status}
              onChange={(e) =>
                setForm((f) => ({ ...f, status: e.target.value as LoadStatus }))
              }
            />
          </FormGrid>

          <FormSection title="Rates (CAD)" />
          <FormGrid>
            <TextInput
              label="Customer rate"
              type="number"
              min="0"
              step="0.01"
              required
              value={form.revenue}
              error={fieldErrors.revenue}
              onChange={(e) => setForm((f) => ({ ...f, revenue: e.target.value }))}
            />
            <TextInput
              label="Carrier rate"
              type="number"
              min="0"
              step="0.01"
              required
              value={form.cost}
              error={fieldErrors.cost}
              onChange={(e) => setForm((f) => ({ ...f, cost: e.target.value }))}
            />
            <TextInput
              label="Additional direct costs"
              type="number"
              min="0"
              step="0.01"
              required
              value={form.extra}
              error={fieldErrors.extra}
              onChange={(e) => setForm((f) => ({ ...f, extra: e.target.value }))}
            />
            <CheckboxField
              label="POD received"
              checked={form.pod}
              onChange={(e) => setForm((f) => ({ ...f, pod: e.target.checked }))}
            />
          </FormGrid>

          <MarginSummary label="Estimated gross margin" value={liveMarginValue} />

          <div className="ff-actions-split">
            <div>
              {editing ? (
                <button
                  type="button"
                  className="ff-btn-danger"
                  disabled={submitting}
                  onClick={() => setConfirmDelete(true)}
                >
                  Delete load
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
                {submitting ? 'Saving…' : 'Save load'}
              </button>
            </div>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={confirmDelete && Boolean(editing)}
        title="Delete load"
        message={`Are you sure you want to delete "${editing?.loadNumber || editing?.id || ''}"? This action cannot be undone.`}
        confirmLabel="Confirm delete"
        confirming={submitting}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void handleConfirmDelete()}
      />

      <ModalDialog
        open={Boolean(assigningLoad)}
        title={
          assigningLoad
            ? `Assign carrier — ${assigningLoad.loadNumber || assigningLoad.id}`
            : 'Assign carrier'
        }
        subtitle={
          assigningLoad
            ? `${assigningLoad.customer} · ${assigningLoad.origin || '—'} → ${assigningLoad.destination || '—'} · Rate ${formatCurrency(assigningLoad.revenue)}`
            : undefined
        }
        onClose={() => setAssigningLoad(null)}
      >
        <form onSubmit={(e) => void handleAssignSubmit(e)}>
          {assignError ? (
            <div className="ff-field-error" style={{ marginBottom: 14 }}>
              {assignError}
            </div>
          ) : null}

          <FormGrid>
            <SelectInput
              label="Carrier"
              required
              placeholder="Select carrier"
              options={activeCarrierOptions}
              value={assignForm.carrierId}
              onChange={(e) => {
                const nextCarrierId = e.target.value
                setAssignForm((f) => ({
                  ...f,
                  carrierId: nextCarrierId,
                  driverId: drivers.some(
                    (d) => d.id === f.driverId && d.carrierId === nextCarrierId,
                  )
                    ? f.driverId
                    : '',
                }))
              }}
            />
            <SelectInput
              label="Driver"
              placeholder="Unassigned"
              options={assignDriverOptions}
              value={assignForm.driverId}
              onChange={(e) =>
                setAssignForm((f) => ({ ...f, driverId: e.target.value }))
              }
            />
            <TextInput
              label="Carrier rate (CAD)"
              type="number"
              min="0"
              step="0.01"
              required
              value={assignForm.cost}
              onChange={(e) =>
                setAssignForm((f) => ({ ...f, cost: e.target.value }))
              }
            />
            <TextInput
              label="Additional direct costs (CAD)"
              type="number"
              min="0"
              step="0.01"
              required
              value={assignForm.extra}
              onChange={(e) =>
                setAssignForm((f) => ({ ...f, extra: e.target.value }))
              }
            />
          </FormGrid>

          <MarginSummary label="Estimated gross margin" value={assignLiveMargin} />

          <div className="ff-actions">
            <button
              type="button"
              className="ff-btn-secondary"
              disabled={assigning}
              onClick={() => setAssigningLoad(null)}
            >
              Cancel
            </button>
            <button type="submit" className="ff-btn-primary" disabled={assigning}>
              {assigning ? 'Assigning…' : 'Assign carrier'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  )
}
