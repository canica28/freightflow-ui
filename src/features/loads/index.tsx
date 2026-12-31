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
  ScheduleRow,
  SelectInput,
  Spinner,
  StatusTag,
  TabBar,
  TextAreaField,
  TextInput,
} from '../../shared/components'
import type { DataTableColumn, SelectOption, TabItem } from '../../shared/components'
import { EQUIPMENT_TYPES, LOAD_STATUSES } from '../../shared/types'
import type {
  Carrier,
  Customer,
  EquipmentType,
  Load,
  LoadStatus,
  ScheduleTimeType,
} from '../../shared/types'
import {
  calculateLoadMargin,
  formatContactNumber,
  formatCurrency,
  formatScheduleWindow,
  toTimeInputValue,
} from '../../shared/utils'
import {
  assignCarrier,
  createLoad,
  deleteLoad,
  listLoadCarriers,
  listLoadCustomers,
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

type LoadModalTab = 'load' | 'carrier'

const LOAD_MODAL_TABS: TabItem<LoadModalTab>[] = [
  { id: 'load', label: 'Load Details' },
  { id: 'carrier', label: 'Carrier Details' },
]

interface LoadFormState {
  customerId: string
  reference: string
  origin: string
  destination: string
  pickup: string
  pickupTimeType: ScheduleTimeType
  pickupTime: string
  pickupTimeTo: string
  pickupConfNumber: string
  delivery: string
  deliveryTimeType: ScheduleTimeType
  deliveryTime: string
  deliveryTimeTo: string
  deliveryConfNumber: string
  equipment: EquipmentType
  commodity: string
  weight: string
  carrierId: string
  driverName: string
  driverPhone: string
  status: LoadStatus
  revenue: string
  cost: string
  extra: string
  pod: boolean
  specialInstructions: string
}

function toFormState(load?: Load): LoadFormState {
  if (!load) {
    return {
      customerId: '',
      reference: '',
      origin: '',
      destination: '',
      pickup: '',
      pickupTimeType: 'By',
      pickupTime: '',
      pickupTimeTo: '',
      pickupConfNumber: '',
      delivery: '',
      deliveryTimeType: 'At',
      deliveryTime: '',
      deliveryTimeTo: '',
      deliveryConfNumber: '',
      equipment: 'Dry Van',
      commodity: '',
      weight: '0',
      carrierId: '',
      driverName: '',
      driverPhone: '',
      status: 'Draft',
      revenue: '0',
      cost: '0',
      extra: '0',
      pod: false,
      specialInstructions: '',
    }
  }
  return {
    customerId: load.customerId ?? '',
    reference: load.reference ?? '',
    origin: load.origin ?? '',
    destination: load.destination ?? '',
    pickup: load.pickup ?? '',
    pickupTimeType: (load.pickupTimeType as ScheduleTimeType) || 'At',
    pickupTime: toTimeInputValue(load.pickupTime),
    pickupTimeTo: toTimeInputValue(load.pickupTimeTo),
    pickupConfNumber: load.pickupConfNumber ?? '',
    delivery: load.delivery ?? '',
    deliveryTimeType: (load.deliveryTimeType as ScheduleTimeType) || 'At',
    deliveryTime: toTimeInputValue(load.deliveryTime),
    deliveryTimeTo: toTimeInputValue(load.deliveryTimeTo),
    deliveryConfNumber: load.deliveryConfNumber ?? '',
    equipment: load.equipment ?? 'Dry Van',
    commodity: load.commodity ?? '',
    weight: String(load.weight ?? 0),
    carrierId: load.carrierId ?? '',
    driverName: load.driverName ?? '',
    driverPhone: formatContactNumber(load.driverPhone),
    status: load.status ?? 'Draft',
    revenue: String(load.revenue ?? 0),
    cost: String(load.cost ?? 0),
    extra: String(load.extra ?? 0),
    pod: Boolean(load.pod),
    specialInstructions: load.specialInstructions ?? '',
  }
}

export function LoadsPage() {
  const [loads, setLoads] = useState<Load[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [carriers, setCarriers] = useState<Carrier[]>([])

  const [search, setSearch] = useState('')
  const [selectedStatuses, setSelectedStatuses] = useState<LoadStatus[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [modalTab, setModalTab] = useState<LoadModalTab>('load')
  const [editing, setEditing] = useState<Load | null>(null)
  const [form, setForm] = useState<LoadFormState>(() => toFormState())
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const [assigningLoad, setAssigningLoad] = useState<Load | null>(null)
  const [assignForm, setAssignForm] = useState({
    carrierId: '',
    driverName: '',
    driverPhone: '',
    cost: '0',
    extra: '0',
  })
  const [assignError, setAssignError] = useState<string | null>(null)
  const [assigning, setAssigning] = useState(false)

  const fetchLoads = useCallback(async (query: string, statuses: LoadStatus[]) => {
    setLoading(true)
    setLoadError(null)
    try {
      const data = await listLoads(query, statuses)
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

  function toggleStatusFilter(status: LoadStatus) {
    setSelectedStatuses((prev) =>
      prev.includes(status) ? prev.filter((s) => s !== status) : [...prev, status],
    )
  }

  useEffect(() => {
    void Promise.all([
      listLoadCustomers().then(setCustomers).catch(() => {}),
      listLoadCarriers().then(setCarriers).catch(() => {}),
    ])
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchLoads(search, selectedStatuses)
    }, 200)
    return () => window.clearTimeout(timer)
  }, [search, selectedStatuses, fetchLoads])

  function openNewModal() {
    setEditing(null)
    setForm(toFormState())
    setModalTab('load')
    setFieldErrors({})
    setSubmitError(null)
    setConfirmDelete(false)
    setModalOpen(true)
  }

  function openEditModal(load: Load) {
    setEditing(load)
    setForm(toFormState(load))
    setModalTab('load')
    setFieldErrors({})
    setSubmitError(null)
    setConfirmDelete(false)
    setModalOpen(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setFieldErrors({})
    setSubmitError(null)

    if (!form.customerId) {
      setModalTab('load')
      setSubmitError('Customer is required.')
      return
    }
    if (!form.origin.trim() || !form.destination.trim()) {
      setModalTab('load')
      setSubmitError('Pickup and delivery addresses are required.')
      return
    }
    if (!form.pickup || !form.delivery) {
      setModalTab('load')
      setSubmitError('Pickup and delivery dates are required.')
      return
    }
    if (
      form.delivery < form.pickup ||
      (form.delivery === form.pickup &&
        form.pickupTime &&
        form.deliveryTime &&
        form.deliveryTime < form.pickupTime)
    ) {
      setModalTab('load')
      setSubmitError('Delivery date and time must be on or after pickup date and time.')
      return
    }
    if (CARRIER_REQUIRED_STATUSES.includes(form.status) && !form.carrierId) {
      setModalTab('carrier')
      setSubmitError('Assign a carrier before selecting this status.')
      return
    }
    if (form.pod && form.status !== 'Delivered') {
      setModalTab('carrier')
      setSubmitError('POD can be recorded for delivered loads only.')
      return
    }

    const payload: LoadPayload = {
      customerId: form.customerId,
      reference: form.reference.trim() ? form.reference.trim() : null,
      origin: form.origin.trim(),
      destination: form.destination.trim(),
      pickup: form.pickup || null,
      pickupTimeType: form.pickupTimeType,
      pickupTime: form.pickupTime || null,
      pickupTimeTo: form.pickupTimeType === 'Between' ? form.pickupTimeTo || null : null,
      pickupTimezone: 'EST',
      delivery: form.delivery || null,
      deliveryTimeType: form.deliveryTimeType,
      deliveryTime: form.deliveryTime || null,
      deliveryTimeTo: form.deliveryTimeType === 'Between' ? form.deliveryTimeTo || null : null,
      deliveryTimezone: 'EST',
      pickupConfNumber: form.pickupConfNumber.trim() || null,
      deliveryConfNumber: form.deliveryConfNumber.trim() || null,
      equipment: form.equipment,
      commodity: form.commodity.trim(),
      weight: Number(form.weight || 0),
      carrierId: form.carrierId ? form.carrierId : null,
      driverName: form.driverName.trim() ? form.driverName.trim() : null,
      driverPhone: form.driverPhone.trim() ? form.driverPhone.trim() : null,
      status: form.status,
      revenue: Number(form.revenue || 0),
      cost: Number(form.cost || 0),
      extra: Number(form.extra || 0),
      pod: form.pod,
      specialInstructions: form.specialInstructions.trim()
        ? form.specialInstructions.trim()
        : null,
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
      driverName: load.driverName ?? '',
      driverPhone: formatContactNumber(load.driverPhone),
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
      driverName: assignForm.driverName.trim() || null,
      driverPhone: assignForm.driverPhone.trim() || null,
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
      key: 'pickupSchedule',
      header: 'Pickup',
      render: (l) => (
        <>
          {l.pickup || '—'}
          <br />
          <span className="ff-muted">
            {formatScheduleWindow(l.pickupTimeType, l.pickupTime, l.pickupTimeTo)}
            {l.pickupConfNumber ? ` · #${l.pickupConfNumber}` : ''}
          </span>
        </>
      ),
    },
    {
      key: 'deliverySchedule',
      header: 'Delivery',
      render: (l) => (
        <>
          {l.delivery || '—'}
          <br />
          <span className="ff-muted">
            {formatScheduleWindow(l.deliveryTimeType, l.deliveryTime, l.deliveryTimeTo)}
            {l.deliveryConfNumber ? ` · #${l.deliveryConfNumber}` : ''}
          </span>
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

      <div className="ff-toolbar" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
        <input
          className="ff-input"
          type="search"
          placeholder="Search ID, customer, carrier, driver or route"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search loads"
        />
        <div
          role="group"
          aria-label="Filter by status"
          style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}
        >
          <button
            type="button"
            className={
              selectedStatuses.length === 0 ? 'ff-btn-primary' : 'ff-btn-secondary'
            }
            style={{ padding: '5px 11px', fontSize: 12 }}
            onClick={() => setSelectedStatuses([])}
          >
            All statuses
          </button>
          {LOAD_STATUSES.map((s) => {
            const active = selectedStatuses.includes(s)
            return (
              <button
                key={s}
                type="button"
                aria-pressed={active}
                className={active ? 'ff-btn-primary' : 'ff-btn-secondary'}
                style={{ padding: '5px 11px', fontSize: 12 }}
                onClick={() => toggleStatusFilter(s)}
              >
                {s}
              </button>
            )
          })}
        </div>
      </div>

      {loadError ? (
        <Notice>
          <span>{loadError} </span>
          <button
            type="button"
            className="ff-btn-secondary"
            onClick={() => void fetchLoads(search, selectedStatuses)}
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
              : search.trim() || selectedStatuses.length > 0
                ? 'No loads match your filters.'
                : 'No loads yet. Click "+ New load" to create one.'
          }
        />
      </Panel>

      <ModalDialog
        open={modalOpen}
        title={editing ? `Edit ${editing.loadNumber || editing.id}` : 'New load'}
        subtitle="Save with load details only, or add carrier & driver details in the second tab."
        onClose={() => setModalOpen(false)}
      >
        <TabBar tabs={LOAD_MODAL_TABS} activeTab={modalTab} onChange={setModalTab} />

        <form onSubmit={(e) => void handleSubmit(e)} style={{ marginTop: 16 }}>
          {submitError ? (
            <div className="ff-field-error" style={{ marginBottom: 14 }}>
              {submitError}
            </div>
          ) : null}

          {modalTab === 'load' ? (
            <>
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
                  label="Pickup Conf #"
                  placeholder="Optional pickup confirmation #"
                  value={form.pickupConfNumber}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, pickupConfNumber: e.target.value }))
                  }
                />
                <TextInput
                  label="Delivery Conf #"
                  placeholder="Optional delivery confirmation #"
                  value={form.deliveryConfNumber}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, deliveryConfNumber: e.target.value }))
                  }
                />
              </FormGrid>
              <div className="ff-schedule-stack">
                <ScheduleRow
                  label="Pickup"
                  required
                  date={form.pickup}
                  timeType={form.pickupTimeType}
                  time={form.pickupTime}
                  timeTo={form.pickupTimeTo}
                  onDateChange={(v) => setForm((f) => ({ ...f, pickup: v }))}
                  onTimeTypeChange={(v) => setForm((f) => ({ ...f, pickupTimeType: v }))}
                  onTimeChange={(v) => setForm((f) => ({ ...f, pickupTime: v }))}
                  onTimeToChange={(v) => setForm((f) => ({ ...f, pickupTimeTo: v }))}
                />
                <ScheduleRow
                  label="Deliver"
                  required
                  date={form.delivery}
                  timeType={form.deliveryTimeType}
                  time={form.deliveryTime}
                  timeTo={form.deliveryTimeTo}
                  onDateChange={(v) => setForm((f) => ({ ...f, delivery: v }))}
                  onTimeTypeChange={(v) => setForm((f) => ({ ...f, deliveryTimeType: v }))}
                  onTimeChange={(v) => setForm((f) => ({ ...f, deliveryTime: v }))}
                  onTimeToChange={(v) => setForm((f) => ({ ...f, deliveryTimeTo: v }))}
                />
              </div>

              <FormSection title="Freight & customer rate" />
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
                <TextInput
                  label="Customer rate (CAD)"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={form.revenue}
                  error={fieldErrors.revenue}
                  onChange={(e) => setForm((f) => ({ ...f, revenue: e.target.value }))}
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

              <div style={{ marginTop: 14 }}>
                <TextAreaField
                  label="Special instructions"
                  rows={2}
                  placeholder="Optional warehouse / equipment / appointment notes"
                  value={form.specialInstructions}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, specialInstructions: e.target.value }))
                  }
                />
              </div>
            </>
          ) : (
            <>
              <FormSection title="Carrier & driver assignment" />
              <FormGrid>
                <SelectInput
                  label="Carrier"
                  placeholder="Unassigned"
                  options={carrierOptions}
                  value={form.carrierId}
                  error={fieldErrors.carrierId}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, carrierId: e.target.value }))
                  }
                />
                <TextInput
                  label="Driver name"
                  placeholder="e.g. Alex Morgan"
                  value={form.driverName}
                  error={fieldErrors.driverName}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, driverName: e.target.value }))
                  }
                />
                <TextInput
                  label="Driver contact number"
                  type="tel"
                  placeholder="(416) 555-0103"
                  value={form.driverPhone}
                  error={fieldErrors.driverPhone}
                  onBlur={() =>
                    setForm((f) => ({
                      ...f,
                      driverPhone: formatContactNumber(f.driverPhone),
                    }))
                  }
                  onChange={(e) =>
                    setForm((f) => ({ ...f, driverPhone: e.target.value }))
                  }
                />
                <CheckboxField
                  label="POD received"
                  checked={form.pod}
                  onChange={(e) => setForm((f) => ({ ...f, pod: e.target.checked }))}
                />
              </FormGrid>

              <FormSection title="Carrier rates (CAD)" />
              <FormGrid>
                <TextInput
                  label="Carrier rate"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.cost}
                  error={fieldErrors.cost}
                  onChange={(e) => setForm((f) => ({ ...f, cost: e.target.value }))}
                />
                <TextInput
                  label="Additional direct costs"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.extra}
                  error={fieldErrors.extra}
                  onChange={(e) => setForm((f) => ({ ...f, extra: e.target.value }))}
                />
              </FormGrid>

              <MarginSummary label="Estimated gross margin" value={liveMarginValue} />
            </>
          )}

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
              onChange={(e) =>
                setAssignForm((f) => ({ ...f, carrierId: e.target.value }))
              }
            />
            <TextInput
              label="Driver name"
              placeholder="e.g. Alex Morgan"
              value={assignForm.driverName}
              onChange={(e) =>
                setAssignForm((f) => ({ ...f, driverName: e.target.value }))
              }
            />
            <TextInput
              label="Driver contact number"
              type="tel"
              placeholder="(416) 555-0103"
              value={assignForm.driverPhone}
              onBlur={() =>
                setAssignForm((f) => ({
                  ...f,
                  driverPhone: formatContactNumber(f.driverPhone),
                }))
              }
              onChange={(e) =>
                setAssignForm((f) => ({ ...f, driverPhone: e.target.value }))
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
