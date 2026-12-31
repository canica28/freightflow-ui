import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError } from '../../shared/api'
import {
  AddressAutocompleteInput,
  Button,
  CheckboxField,
  DataTable,
  FormActions,
  FormGrid,
  FormSection,
  MarginSummary,
  MetricCard,
  ModalDialog,
  Notice,
  PageHeader,
  Panel,
  ScheduleRow,
  SelectInput,
  Spinner,
  StatusTag,
  TabBar,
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
  toTimeInputValue,
} from '../../shared/utils'
import {
  createDashboardLoad,
  listDashboardCarriers,
  listDashboardCustomers,
  listDashboardLoads,
  updateDashboardLoad,
} from './dashboardApi'
import type { DashboardLoadPayload } from './dashboardApi'

const CARRIER_REQUIRED_STATUSES: LoadStatus[] = [
  'Carrier assigned',
  'Dispatched',
  'Picked up',
  'In transit',
  'Delivered',
]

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
  }
}

export function DashboardPage() {
  const [loads, setLoads] = useState<Load[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [carriers, setCarriers] = useState<Carrier[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [modalTab, setModalTab] = useState<LoadModalTab>('load')
  const [editingLoad, setEditingLoad] = useState<Load | null>(null)
  const [form, setForm] = useState<LoadFormState>(() => toFormState())
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [refreshTick, setRefreshTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      listDashboardLoads(),
      listDashboardCustomers(),
      listDashboardCarriers(),
    ])
      .then(([loadsData, customersData, carriersData]) => {
        if (cancelled) return
        setLoads(loadsData)
        setCustomers(customersData)
        setCarriers(carriersData)
        setLoadError(null)
      })
      .catch((err) => {
        if (cancelled) return
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Unable to load dashboard data. Make sure freightflow-api is running.',
        )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [refreshTick])

  const retryFetch = useCallback(() => {
    setLoading(true)
    setLoadError(null)
    setRefreshTick((t) => t + 1)
  }, [])

  const nonCancelled = useMemo(
    () => loads.filter((l) => l.status !== 'Cancelled'),
    [loads],
  )
  const assignedLoads = useMemo(
    () => nonCancelled.filter((l) => Boolean(l.carrierId)),
    [nonCancelled],
  )

  const activeLoadsCount = nonCancelled.filter((l) => l.status !== 'Delivered').length
  const inTransitCount = nonCancelled.filter((l) => l.status === 'In transit').length
  const bookedRevenue = assignedLoads.reduce((sum, l) => sum + Number(l.revenue || 0), 0)
  const estimatedMargin = assignedLoads.reduce((sum, l) => sum + calculateLoadMargin(l), 0)

  const actionItems = [
    {
      label: 'Loads without carrier',
      count: nonCancelled.filter((l) => !l.carrierId && l.status !== 'Draft').length,
    },
    {
      label: 'Delivered – POD pending',
      count: nonCancelled.filter((l) => l.status === 'Delivered' && !l.pod).length,
    },
    {
      label: 'Available loads',
      count: nonCancelled.filter((l) => l.status === 'Available').length,
    },
  ]

  const statusBreakdown = LOAD_STATUSES.filter((s) => s !== 'Cancelled').map((status) => ({
    status,
    count: nonCancelled.filter((l) => l.status === status).length,
  }))

  const columns: DataTableColumn<Load>[] = [
    {
      key: 'id',
      header: 'Load ID',
      className: 'ff-link',
      render: (l) => l.loadNumber || l.id,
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
      render: (l) => l.carrier || 'Unassigned',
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

  const customerOptions: SelectOption[] = customers.map((c) => ({
    value: c.id,
    label: c.name,
  }))
  const carrierOptions: SelectOption[] = carriers
    .filter((c) => c.active !== false || (editingLoad && c.id === editingLoad.carrierId))
    .map((c) => ({
      value: c.id,
      label: c.active === false ? `${c.name} (Inactive)` : c.name,
    }))
  const equipmentOptions: SelectOption[] = EQUIPMENT_TYPES.map((e) => ({
    value: e,
    label: e,
  }))
  const statusOptions: SelectOption[] = LOAD_STATUSES.map((s) => ({
    value: s,
    label: s,
  }))

  const liveMarginValue = form.carrierId
    ? formatCurrency(Number(form.revenue || 0) - Number(form.cost || 0) - Number(form.extra || 0))
    : 'Pending carrier assignment'

  function openNewModal() {
    setEditingLoad(null)
    setForm(toFormState())
    setModalTab('load')
    setFormError(null)
    setModalOpen(true)
  }

  function openEditModal(load: Load) {
    setEditingLoad(load)
    setForm(toFormState(load))
    setModalTab('load')
    setFormError(null)
    setModalOpen(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setFormError(null)

    if (!form.customerId) {
      setModalTab('load')
      setFormError('Customer is required.')
      return
    }
    if (!form.pickup || !form.delivery) {
      setModalTab('load')
      setFormError('Pickup and delivery date & time are required.')
      return
    }
    if (form.delivery < form.pickup) {
      setModalTab('load')
      setFormError('Delivery date and time must be on or after pickup date and time.')
      return
    }
    if (CARRIER_REQUIRED_STATUSES.includes(form.status) && !form.carrierId) {
      setModalTab('carrier')
      setFormError('Assign a carrier before selecting this status.')
      return
    }
    if (form.pod && form.status !== 'Delivered') {
      setModalTab('carrier')
      setFormError('POD can be recorded for delivered loads only.')
      return
    }

    const payload: DashboardLoadPayload = {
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
    }

    setSubmitting(true)
    try {
      if (editingLoad) {
        const updated = await updateDashboardLoad(editingLoad.id, payload)
        setLoads((prev) => prev.map((l) => (l.id === updated.id ? updated : l)))
      } else {
        const created = await createDashboardLoad(payload)
        setLoads((prev) => [created, ...prev])
      }
      setModalOpen(false)
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Failed to save load.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Operations overview"
        subtitle="Manage your freight business in one workspace."
        action={<Button onClick={openNewModal}>+ New load</Button>}
      />

      {loadError ? (
        <Notice>
          <span>{loadError} </span>
          <button
            type="button"
            className="ff-btn-secondary"
            onClick={retryFetch}
          >
            Retry
          </button>
        </Notice>
      ) : null}

      <div className="ff-metrics">
        <MetricCard label="Active loads" value={activeLoadsCount} />
        <MetricCard label="In transit" value={inTransitCount} />
        <MetricCard
          label="Booked revenue"
          value={formatCurrency(bookedRevenue)}
          subtitle="Assigned loads"
        />
        <MetricCard
          label="Estimated gross margin"
          value={formatCurrency(estimatedMargin)}
          subtitle="Before overhead"
        />
      </div>

      <div className="ff-split">
        <Panel title="Action required">
          {actionItems.map((item) => (
            <div key={item.label} className="ff-task">
              <span>{item.label}</span>
              <b>{item.count}</b>
            </div>
          ))}
        </Panel>

        <Panel title="Shipment status">
          {statusBreakdown.map((item) => (
            <div key={item.status} className="ff-task">
              <StatusTag status={item.status} />
              <b>{item.count}</b>
            </div>
          ))}
        </Panel>
      </div>

      <Panel title="Recent loads" action={loading ? <Spinner /> : undefined}>
        <DataTable
          columns={columns}
          data={loads.slice(0, 6)}
          getRowKey={(l) => l.id}
          onRowClick={openEditModal}
          emptyMessage={
            loading
              ? 'Loading loads…'
              : 'No loads yet. Click "+ New load" to create one.'
          }
        />
      </Panel>

      <ModalDialog
        open={modalOpen}
        title={editingLoad ? `Edit ${editingLoad.loadNumber || editingLoad.id}` : 'New load'}
        subtitle="Save with load details only, or add carrier & driver details in the second tab."
        onClose={() => setModalOpen(false)}
      >
        <TabBar tabs={LOAD_MODAL_TABS} activeTab={modalTab} onChange={setModalTab} />

        <form onSubmit={(e) => void handleSubmit(e)} style={{ marginTop: 16 }}>
          {formError ? (
            <div className="ff-field-error" style={{ marginBottom: 14 }}>
              {formError}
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
                  onChange={(e) => setForm((f) => ({ ...f, customerId: e.target.value }))}
                />
                <TextInput
                  label="Customer reference"
                  value={form.reference}
                  onChange={(e) => setForm((f) => ({ ...f, reference: e.target.value }))}
                />
              </FormGrid>

              <FormSection title="Pickup & delivery" />
              <FormGrid>
                <AddressAutocompleteInput
                  label="Pickup address / city"
                  required
                  value={form.origin}
                  onChange={(val) => setForm((f) => ({ ...f, origin: val }))}
                />
                <AddressAutocompleteInput
                  label="Delivery address / city"
                  required
                  value={form.destination}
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
                  options={equipmentOptions}
                  value={form.equipment}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, equipment: e.target.value as EquipmentType }))
                  }
                />
                <TextInput
                  label="Commodity"
                  required
                  value={form.commodity}
                  onChange={(e) => setForm((f) => ({ ...f, commodity: e.target.value }))}
                />
                <TextInput
                  label="Weight (lbs)"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={form.weight}
                  onChange={(e) => setForm((f) => ({ ...f, weight: e.target.value }))}
                />
                <TextInput
                  label="Customer rate (CAD)"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={form.revenue}
                  onChange={(e) => setForm((f) => ({ ...f, revenue: e.target.value }))}
                />
                <SelectInput
                  label="Status"
                  required
                  options={statusOptions}
                  value={form.status}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, status: e.target.value as LoadStatus }))
                  }
                />
              </FormGrid>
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
                  onChange={(e) =>
                    setForm((f) => ({ ...f, carrierId: e.target.value }))
                  }
                />
                <TextInput
                  label="Driver name"
                  placeholder="e.g. Alex Morgan"
                  value={form.driverName}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, driverName: e.target.value }))
                  }
                />
                <TextInput
                  label="Driver contact number"
                  type="tel"
                  placeholder="(416) 555-0103"
                  value={form.driverPhone}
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
                  onChange={(e) => setForm((f) => ({ ...f, cost: e.target.value }))}
                />
                <TextInput
                  label="Additional direct costs"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.extra}
                  onChange={(e) => setForm((f) => ({ ...f, extra: e.target.value }))}
                />
              </FormGrid>

              <MarginSummary label="Estimated gross margin" value={liveMarginValue} />
            </>
          )}

          <FormActions
            onCancel={() => setModalOpen(false)}
            submitLabel={submitting ? 'Saving…' : 'Save load'}
            submitting={submitting}
          />
        </form>
      </ModalDialog>
    </div>
  )
}
