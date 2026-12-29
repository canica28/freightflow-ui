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
  createDashboardLoad,
  listDashboardCarriers,
  listDashboardCustomers,
  listDashboardDrivers,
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

export function DashboardPage() {
  const [loads, setLoads] = useState<Load[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [carriers, setCarriers] = useState<Carrier[]>([])
  const [drivers, setDrivers] = useState<Driver[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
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
      listDashboardDrivers(),
    ])
      .then(([loadsData, customersData, carriersData, driversData]) => {
        if (cancelled) return
        setLoads(loadsData)
        setCustomers(customersData)
        setCarriers(carriersData)
        setDrivers(driversData)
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
  const driverOptions: SelectOption[] = drivers
    .filter((d) => d.carrierId === form.carrierId)
    .map((d) => ({ value: d.id, label: d.name }))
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
    setFormError(null)
    setModalOpen(true)
  }

  function openEditModal(load: Load) {
    setEditingLoad(load)
    setForm(toFormState(load))
    setFormError(null)
    setModalOpen(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setFormError(null)

    if (form.delivery && form.pickup && form.delivery < form.pickup) {
      setFormError('Delivery date must be on or after pickup date.')
      return
    }
    if (CARRIER_REQUIRED_STATUSES.includes(form.status) && !form.carrierId) {
      setFormError('Assign a carrier before selecting this status.')
      return
    }
    if (form.pod && form.status !== 'Delivered') {
      setFormError('POD can be recorded for delivered loads only.')
      return
    }

    const payload: DashboardLoadPayload = {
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
        subtitle="Freight order and shipment details"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={(e) => void handleSubmit(e)}>
          {formError ? (
            <div className="ff-field-error" style={{ marginBottom: 14 }}>
              {formError}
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
              label="Pickup date"
              type="date"
              required
              value={form.pickup}
              onChange={(e) => setForm((f) => ({ ...f, pickup: e.target.value }))}
            />
            <TextInput
              label="Delivery date"
              type="date"
              required
              value={form.delivery}
              onChange={(e) => setForm((f) => ({ ...f, delivery: e.target.value }))}
            />
          </FormGrid>

          <FormSection title="Freight & dispatch" />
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
            <SelectInput
              label="Carrier"
              placeholder="Unassigned"
              options={carrierOptions}
              value={form.carrierId}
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
              onChange={(e) => setForm((f) => ({ ...f, driverId: e.target.value }))}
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

          <FormSection title="Rates (CAD)" />
          <FormGrid>
            <TextInput
              label="Customer rate"
              type="number"
              min="0"
              step="0.01"
              required
              value={form.revenue}
              onChange={(e) => setForm((f) => ({ ...f, revenue: e.target.value }))}
            />
            <TextInput
              label="Carrier rate"
              type="number"
              min="0"
              step="0.01"
              required
              value={form.cost}
              onChange={(e) => setForm((f) => ({ ...f, cost: e.target.value }))}
            />
            <TextInput
              label="Additional direct costs"
              type="number"
              min="0"
              step="0.01"
              required
              value={form.extra}
              onChange={(e) => setForm((f) => ({ ...f, extra: e.target.value }))}
            />
            <CheckboxField
              label="POD received"
              checked={form.pod}
              onChange={(e) => setForm((f) => ({ ...f, pod: e.target.checked }))}
            />
          </FormGrid>

          <MarginSummary label="Estimated gross margin" value={liveMarginValue} />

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
