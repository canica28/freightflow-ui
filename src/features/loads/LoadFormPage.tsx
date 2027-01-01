import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ApiError } from '../../shared/api'
import {
  AddressAutocompleteInput,
  CheckboxField,
  ConfirmDialog,
  FormGrid,
  FormSection,
  MarginSummary,
  Notice,
  PageHeader,
  Panel,
  ScheduleRow,
  SelectInput,
  Spinner,
  TabBar,
  TextAreaField,
  TextInput,
} from '../../shared/components'
import type { SelectOption, TabItem } from '../../shared/components'
import {
  EQUIPMENT_TYPES,
  FREIGHT_MODES,
  LOAD_STATUSES,
  SERVICE_LEVELS,
  TRAILER_SIZES,
} from '../../shared/types'
import type {
  Carrier,
  Customer,
  EquipmentType,
  Load,
  LoadStatus,
  ScheduleTimeType,
} from '../../shared/types'
import {
  formatContactNumber,
  formatCurrency,
  toTimeInputValue,
} from '../../shared/utils'
import {
  createLoad,
  deleteLoad,
  getLoad,
  listLoadCarriers,
  listLoadCustomers,
  updateLoad,
} from './loadsApi'
import type { LoadPayload } from './loadsApi'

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

const TRAILER_SIZE_OPTIONS: SelectOption[] = TRAILER_SIZES.map((s) => ({
  value: s,
  label: s,
}))

const SERVICE_LEVEL_OPTIONS: SelectOption[] = SERVICE_LEVELS.map((s) => ({
  value: s,
  label: s,
}))

const TEMP_UNIT_OPTIONS: SelectOption[] = [
  { value: '°F', label: '°F' },
  { value: '°C', label: '°C' },
]

const REEFER_OP_OPTIONS: SelectOption[] = [
  { value: 'Not specified', label: 'Not specified' },
  { value: 'Continuous', label: 'Continuous' },
  { value: 'Start / stop', label: 'Start / stop' },
]

type LoadFormTab = 'load' | 'carrier'

const LOAD_TABS: TabItem<LoadFormTab>[] = [
  { id: 'load', label: 'Load Details' },
  { id: 'carrier', label: 'Carrier Details' },
]

export function LoadFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  const navigate = useNavigate()

  const [customers, setCustomers] = useState<Customer[]>([])
  const [carriers, setCarriers] = useState<Carrier[]>([])
  const [existingLoad, setExistingLoad] = useState<Load | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<LoadFormTab>('load')

  const [form, setForm] = useState({
    customerId: '',
    reference: '',
    origin: '',
    destination: '',
    pickup: '',
    pickupTimeType: 'By' as ScheduleTimeType,
    pickupTime: '',
    pickupTimeTo: '',
    pickupConfNumber: '',
    delivery: '',
    deliveryTimeType: 'At' as ScheduleTimeType,
    deliveryTime: '',
    deliveryTimeTo: '',
    deliveryConfNumber: '',
    equipment: 'Dry Van' as EquipmentType,
    freightMode: 'FTL',
    trailerSize: '53 ft',
    serviceLevel: 'Standard',
    temperature: '',
    tempUnit: '°F',
    reeferType: 'Continuous',
    commodity: '',
    weight: '0',
    skids: '',
    carrierId: '',
    driverName: '',
    driverPhone: '',
    status: 'Draft' as LoadStatus,
    revenue: '0',
    cost: '0',
    extra: '0',
    pod: false,
    specialInstructions: '',
  })

  const [submitError, setSubmitError] = useState<string | null>(null)
  const [saveNotice, setSaveNotice] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const loadedIdRef = useRef<string | null>(null)
  const effectiveId = id ?? existingLoad?.id

  useEffect(() => {
    if (id && loadedIdRef.current === id) return
    let cancelled = false
    Promise.all([
      listLoadCustomers().catch(() => []),
      listLoadCarriers().catch(() => []),
      id ? getLoad(id) : Promise.resolve(null),
    ])
      .then(([custData, carrData, loadData]) => {
        if (cancelled) return
        setCustomers(custData)
        setCarriers(carrData)
        if (loadData) {
          setExistingLoad(loadData)
          setForm({
            customerId: loadData.customerId ?? '',
            reference: loadData.reference ?? '',
            origin: loadData.origin ?? '',
            destination: loadData.destination ?? '',
            pickup: loadData.pickup ?? '',
            pickupTimeType: (loadData.pickupTimeType as ScheduleTimeType) || 'At',
            pickupTime: toTimeInputValue(loadData.pickupTime),
            pickupTimeTo: toTimeInputValue(loadData.pickupTimeTo),
            pickupConfNumber: loadData.pickupConfNumber ?? '',
            delivery: loadData.delivery ?? '',
            deliveryTimeType: (loadData.deliveryTimeType as ScheduleTimeType) || 'At',
            deliveryTime: toTimeInputValue(loadData.deliveryTime),
            deliveryTimeTo: toTimeInputValue(loadData.deliveryTimeTo),
            deliveryConfNumber: loadData.deliveryConfNumber ?? '',
            equipment: loadData.equipment ?? 'Dry Van',
            freightMode: loadData.freightMode ?? 'FTL',
            trailerSize: loadData.trailerSize ?? '53 ft',
            serviceLevel: loadData.serviceLevel ?? 'Standard',
            temperature: loadData.temperature != null ? String(loadData.temperature) : '',
            tempUnit: loadData.tempUnit ?? '°F',
            reeferType: loadData.reeferType ?? 'Continuous',
            commodity: loadData.commodity ?? '',
            weight: String(loadData.weight ?? 0),
            skids: loadData.skids != null ? String(loadData.skids) : '',
            carrierId: loadData.carrierId ?? '',
            driverName: loadData.driverName ?? '',
            driverPhone: formatContactNumber(loadData.driverPhone),
            status: loadData.status ?? 'Draft',
            revenue: String(loadData.revenue ?? 0),
            cost: String(loadData.cost ?? 0),
            extra: String(loadData.extra ?? 0),
            pod: Boolean(loadData.pod),
            specialInstructions: loadData.specialInstructions ?? '',
          })
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setSubmitError(err instanceof Error ? err.message : 'Unable to load form data.')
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
    setSubmitError(null)

    if (!form.customerId) {
      setActiveTab('load')
      setSubmitError('Customer is required.')
      return
    }
    if (!form.origin.trim() || !form.destination.trim()) {
      setActiveTab('load')
      setSubmitError('Pickup and delivery addresses are required.')
      return
    }
    if (!form.pickup || !form.delivery) {
      setActiveTab('load')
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
      setActiveTab('load')
      setSubmitError('Delivery date and time must be on or after pickup date and time.')
      return
    }
    if (CARRIER_REQUIRED_STATUSES.includes(form.status) && !form.carrierId) {
      setActiveTab('carrier')
      setSubmitError('Assign a carrier before selecting this status.')
      return
    }
    if (form.pod && form.status !== 'Delivered') {
      setActiveTab('carrier')
      setSubmitError('POD can be recorded for delivered loads only.')
      return
    }

    const payload: LoadPayload = {
      customerId: form.customerId,
      reference: form.reference.trim() || null,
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
      freightMode: form.freightMode,
      trailerSize: form.trailerSize,
      serviceLevel: form.serviceLevel,
      temperature:
        form.equipment === 'Reefer' && form.temperature.trim()
          ? Number(form.temperature)
          : null,
      tempUnit: form.equipment === 'Reefer' ? form.tempUnit : null,
      reeferType: form.equipment === 'Reefer' ? form.reeferType : null,
      commodity: form.commodity.trim(),
      weight: Number(form.weight || 0),
      skids: form.skids.trim() ? Number(form.skids) : null,
      carrierId: form.carrierId || null,
      driverName: form.driverName.trim() || null,
      driverPhone: form.driverPhone.trim() || null,
      status: form.status,
      revenue: Number(form.revenue || 0),
      cost: Number(form.cost || 0),
      extra: Number(form.extra || 0),
      pod: form.pod,
      specialInstructions: form.specialInstructions.trim() || null,
    }

    setSubmitting(true)
    setSaveNotice(null)
    try {
      const saved = effectiveId
        ? await updateLoad(effectiveId, payload)
        : await createLoad(payload)
      setExistingLoad(saved)
      loadedIdRef.current = saved.id
      if (activeTab === 'load') {
        if (!id) {
          navigate(`/loads/${saved.id}/edit`, { replace: true })
        }
        setActiveTab('carrier')
        setSaveNotice(
          `Load ${saved.loadNumber || saved.id} saved. Add carrier details below or click Cancel.`,
        )
      } else {
        navigate(`/loads/${saved.id}`)
      }
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : 'Failed to save load.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleConfirmDelete() {
    if (!id) return
    setSubmitting(true)
    try {
      await deleteLoad(id)
      navigate('/loads')
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to delete load.')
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

  const customerOptions: SelectOption[] = customers.map((c) => ({
    value: c.id,
    label: c.name,
  }))
  const carrierOptions: SelectOption[] = carriers
    .filter((c) => c.active !== false || (existingLoad && c.id === existingLoad.carrierId))
    .map((c) => ({
      value: c.id,
      label: c.active === false ? `${c.name} (Inactive)` : c.name,
    }))
  const liveMargin = form.carrierId
    ? formatCurrency(Number(form.revenue || 0) - Number(form.cost || 0) - Number(form.extra || 0))
    : 'Pending carrier assignment'

  return (
    <div className="ff-form-page">
      <div style={{ marginBottom: 10 }}>
        <Link to={id ? `/loads/${id}` : '/loads'} className="ff-link" style={{ fontSize: 13 }}>
          ← {id ? 'Back to Load' : 'All Loads'}
        </Link>
      </div>

      <PageHeader
        title={isEdit ? `Edit Load — ${existingLoad?.loadNumber || id}` : 'New Load'}
        subtitle="Enter freight order details, schedule windows, and optional carrier/driver assignment."
      />

      {submitError ? <Notice>{submitError}</Notice> : null}
      {saveNotice ? <Notice>{saveNotice}</Notice> : null}

      <Panel title="Freight Order">
        <TabBar tabs={LOAD_TABS} activeTab={activeTab} onChange={setActiveTab} />

        <form onSubmit={(e) => void handleSubmit(e)} style={{ padding: 20 }}>
          {activeTab === 'load' ? (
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

              <FormSection title="Freight mode, equipment & customer rate" />
              <div className="ff-mode-choices" role="radiogroup" aria-label="Freight mode">
                {FREIGHT_MODES.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    role="radio"
                    aria-checked={form.freightMode === m.value}
                    className={
                      form.freightMode === m.value
                        ? 'ff-mode-choice selected'
                        : 'ff-mode-choice'
                    }
                    onClick={() => setForm((f) => ({ ...f, freightMode: m.value }))}
                  >
                    <strong>{m.label}</strong>
                    <span>{m.desc}</span>
                  </button>
                ))}
              </div>

              <FormGrid>
                <SelectInput
                  label="Equipment"
                  required
                  options={EQUIPMENT_OPTIONS}
                  value={form.equipment}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, equipment: e.target.value as EquipmentType }))
                  }
                />
                <SelectInput
                  label="Trailer / equipment size"
                  options={TRAILER_SIZE_OPTIONS}
                  value={form.trailerSize}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, trailerSize: e.target.value }))
                  }
                />
                <SelectInput
                  label="Service level"
                  options={SERVICE_LEVEL_OPTIONS}
                  value={form.serviceLevel}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, serviceLevel: e.target.value }))
                  }
                />
                <TextInput
                  label="Commodity"
                  required
                  value={form.commodity}
                  onChange={(e) => setForm((f) => ({ ...f, commodity: e.target.value }))}
                />
                {form.equipment === 'Reefer' ? (
                  <>
                    <TextInput
                      label="Set temperature"
                      type="number"
                      step="0.1"
                      placeholder="34"
                      value={form.temperature}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, temperature: e.target.value }))
                      }
                    />
                    <SelectInput
                      label="Temperature unit"
                      options={TEMP_UNIT_OPTIONS}
                      value={form.tempUnit}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, tempUnit: e.target.value }))
                      }
                    />
                    <SelectInput
                      label="Reefer operation"
                      options={REEFER_OP_OPTIONS}
                      value={form.reeferType}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, reeferType: e.target.value }))
                      }
                    />
                  </>
                ) : null}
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
                  label="Number of skids"
                  type="number"
                  min="0"
                  step="1"
                  placeholder="e.g. 6"
                  value={form.skids}
                  onChange={(e) => setForm((f) => ({ ...f, skids: e.target.value }))}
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
                  options={STATUS_OPTIONS}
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
                  onChange={(e) => {
                    const nextCarrierId = e.target.value
                    setForm((f) => ({
                      ...f,
                      carrierId: nextCarrierId,
                      status:
                        nextCarrierId && (f.status === 'Draft' || f.status === 'Available')
                          ? 'Carrier assigned'
                          : f.status,
                    }))
                  }}
                />
                <TextInput
                  label="Driver name"
                  placeholder="e.g. Alex Morgan"
                  value={form.driverName}
                  onChange={(e) => setForm((f) => ({ ...f, driverName: e.target.value }))}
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
                  onChange={(e) => setForm((f) => ({ ...f, driverPhone: e.target.value }))}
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

              <div style={{ marginTop: 14 }}>
                <TextAreaField
                  label="Carrier note"
                  rows={3}
                  placeholder="Notes printed as Carrier Note on the Rate Confirmation PDF"
                  value={form.specialInstructions}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, specialInstructions: e.target.value }))
                  }
                />
              </div>

              <MarginSummary label="Estimated gross margin" value={liveMargin} />
            </>
          )}

          <div className="ff-actions-split">
            <div>
              {isEdit ? (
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
                onClick={() => navigate(effectiveId ? `/loads/${effectiveId}` : '/loads')}
              >
                Cancel
              </button>
              <button type="submit" className="ff-btn-primary" disabled={submitting}>
                {submitting
                  ? 'Saving…'
                  : activeTab === 'load'
                    ? 'Save & Continue to Carrier Details'
                    : 'Save load'}
              </button>
            </div>
          </div>
        </form>
      </Panel>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete load"
        message={`Are you sure you want to delete "${existingLoad?.loadNumber || id}"? This action cannot be undone.`}
        confirmLabel="Confirm delete"
        confirming={submitting}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  )
}
