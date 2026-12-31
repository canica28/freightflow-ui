import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError } from '../../shared/api'
import {
  CheckboxField,
  DataTable,
  FormActions,
  FormGrid,
  FormSection,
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
import type { LoadStatus, Shipment } from '../../shared/types'
import { calculateLoadMargin, formatContactNumber, formatCurrency } from '../../shared/utils'
import {
  getShipmentPdfUrl,
  listShipmentEvents,
  listShipments,
  updateShipmentStatus,
} from './shipmentsApi'
import type { ShipmentStatusEvent } from './shipmentsApi'

const TRACKING_STEPS: LoadStatus[] = [
  'Carrier assigned',
  'Dispatched',
  'Picked up',
  'In transit',
  'Delivered',
]

const SHIPMENT_STATUSES: LoadStatus[] = [...TRACKING_STEPS, 'Cancelled']

const STATUS_OPTIONS: SelectOption[] = SHIPMENT_STATUSES.map((s) => ({
  value: s,
  label: s,
}))

function getNextStatus(status: LoadStatus): LoadStatus | null {
  const idx = TRACKING_STEPS.indexOf(status)
  if (idx < 0 || idx >= TRACKING_STEPS.length - 1) return null
  return TRACKING_STEPS[idx + 1]
}

interface StatusFormState {
  status: LoadStatus
  pod: boolean
  location: string
  note: string
}

export function ShipmentsPage() {
  const [shipments, setShipments] = useState<Shipment[]>([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All statuses')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [tracking, setTracking] = useState<Shipment | null>(null)
  const [events, setEvents] = useState<ShipmentStatusEvent[]>([])
  const [eventsLoading, setEventsLoading] = useState(false)
  const [form, setForm] = useState<StatusFormState>({
    status: 'Carrier assigned',
    pod: false,
    location: '',
    note: '',
  })
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const fetchShipments = useCallback(async (query: string, status: string) => {
    setLoading(true)
    setLoadError(null)
    try {
      const data = await listShipments(query, status)
      setShipments(data)
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Unable to load shipments. Make sure freightflow-api is running.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchShipments(search, statusFilter)
    }, 200)
    return () => window.clearTimeout(timer)
  }, [search, statusFilter, fetchShipments])

  function openTrackingModal(shipment: Shipment) {
    setTracking(shipment)
    setForm({
      status: shipment.status,
      pod: Boolean(shipment.pod),
      location: '',
      note: '',
    })
    setSubmitError(null)
    setEvents([])
    setEventsLoading(true)
    void listShipmentEvents(shipment.id)
      .then(setEvents)
      .catch(() => setEvents([]))
      .finally(() => setEventsLoading(false))
  }

  function openShipmentPdf(shipment: Shipment) {
    window.open(getShipmentPdfUrl(shipment.id), '_blank', 'noopener,noreferrer')
  }

  async function handleQuickAdvance(shipment: Shipment, nextStatus: LoadStatus) {
    try {
      const updated = await updateShipmentStatus(shipment.id, {
        status: nextStatus,
        pod: shipment.pod,
        note: `Advanced to ${nextStatus}`,
      })
      setShipments((prev) => prev.map((s) => (s.id === updated.id ? updated : s)))
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Failed to advance shipment status.',
      )
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!tracking) return
    setSubmitError(null)

    if (form.pod && form.status !== 'Delivered') {
      setSubmitError('POD can be recorded for delivered loads only.')
      return
    }

    setSubmitting(true)
    try {
      const updated = await updateShipmentStatus(tracking.id, {
        status: form.status,
        pod: form.pod,
        location: form.location.trim() || null,
        note: form.note.trim() || null,
      })
      setShipments((prev) => prev.map((s) => (s.id === updated.id ? updated : s)))
      setTracking(null)
    } catch (err) {
      setSubmitError(
        err instanceof ApiError ? err.message : 'Failed to update shipment status.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const currentStepIndex = tracking ? TRACKING_STEPS.indexOf(form.status) : -1

  const columns: DataTableColumn<Shipment>[] = [
    {
      key: 'id',
      header: 'Load ID',
      className: 'ff-link',
      render: (s) => s.loadNumber || s.id,
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (s) => s.customer,
    },
    {
      key: 'route',
      header: 'Pickup → Delivery',
      render: (s) => (
        <>
          {s.origin || '—'}
          <br />
          <span className="ff-muted">→ {s.destination || '—'}</span>
        </>
      ),
    },
    {
      key: 'carrier',
      header: 'Carrier',
      render: (s) => s.carrier || 'Unassigned',
    },
    {
      key: 'driver',
      header: 'Driver',
      render: (s) =>
        s.driverName ? (
          <>
            {s.driverName}
            {s.driverPhone ? (
              <>
                <br />
                <span className="ff-muted">{formatContactNumber(s.driverPhone)}</span>
              </>
            ) : null}
          </>
        ) : (
          'Unassigned'
        ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (s) => <StatusTag status={s.status} />,
    },
    {
      key: 'pod',
      header: 'POD',
      render: (s) =>
        s.pod ? (
          <span className="ff-good">Received</span>
        ) : (
          <span className="ff-muted">Pending</span>
        ),
    },
    {
      key: 'margin',
      header: 'Est. margin',
      render: (s) => {
        const margin = calculateLoadMargin(s)
        return (
          <span className={margin < 0 ? 'ff-bad' : 'ff-good'}>
            {formatCurrency(margin)}
          </span>
        )
      },
    },
    {
      key: 'action',
      header: 'Actions',
      render: (s) => {
        const next = getNextStatus(s.status)
        return (
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="ff-btn-primary"
              style={{ padding: '5px 10px', fontSize: 12 }}
              onClick={(e) => {
                e.stopPropagation()
                openShipmentPdf(s)
              }}
            >
              View PDF
            </button>
            {next ? (
              <button
                type="button"
                className="ff-btn-secondary"
                style={{ padding: '5px 10px', fontSize: 12 }}
                onClick={(e) => {
                  e.stopPropagation()
                  void handleQuickAdvance(s, next)
                }}
              >
                Mark {next}
              </button>
            ) : null}
          </div>
        )
      },
    },
  ]

  return (
    <div>
      <PageHeader
        title="Shipments"
        subtitle="Track assigned loads, download dispatch PDFs, and update delivery milestones."
      />

      <div className="ff-toolbar">
        <input
          className="ff-input"
          type="search"
          placeholder="Search ID, customer, carrier or route"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search shipments"
        />
        <select
          className="ff-select"
          style={{ width: 'auto', minWidth: 180 }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter shipments by status"
        >
          <option value="All statuses">All statuses</option>
          {SHIPMENT_STATUSES.map((s) => (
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
            onClick={() => void fetchShipments(search, statusFilter)}
          >
            Retry
          </button>
        </Notice>
      ) : null}

      <Panel
        title={
          loading
            ? 'Shipments'
            : `${shipments.length} ${shipments.length === 1 ? 'shipment' : 'shipments'}`
        }
        action={loading ? <Spinner /> : undefined}
      >
        <DataTable
          columns={columns}
          data={shipments}
          getRowKey={(s) => s.id}
          onRowClick={openTrackingModal}
          emptyMessage={
            loading
              ? 'Loading shipments…'
              : search.trim() || statusFilter !== 'All statuses'
                ? 'No shipments match your filters.'
                : 'No assigned shipments yet. Assign a carrier to a load to track it here.'
          }
        />
      </Panel>

      <ModalDialog
        open={Boolean(tracking)}
        title={
          tracking
            ? `Track shipment — ${tracking.loadNumber || tracking.id}`
            : 'Track shipment'
        }
        subtitle={
          tracking
            ? `${tracking.customer} · ${tracking.carrier || 'Unassigned'} · ${tracking.origin || '—'} → ${tracking.destination || '—'}`
            : undefined
        }
        onClose={() => setTracking(null)}
      >
        <div className="ff-stepper" aria-label="Shipment progress">
          {TRACKING_STEPS.map((step, idx) => {
            const cls =
              idx < currentStepIndex
                ? 'ff-step ff-step-done'
                : idx === currentStepIndex
                  ? 'ff-step ff-step-current'
                  : 'ff-step'
            return (
              <div key={step} className={cls}>
                {step}
              </div>
            )
          })}
        </div>

        <form onSubmit={(e) => void handleSubmit(e)}>
          {submitError ? (
            <div className="ff-field-error" style={{ marginBottom: 14 }}>
              {submitError}
            </div>
          ) : null}

          <FormGrid>
            <SelectInput
              label="Status"
              required
              options={STATUS_OPTIONS}
              value={form.status}
              onChange={(e) =>
                setForm((f) => ({ ...f, status: e.target.value as LoadStatus }))
              }
            />
            <CheckboxField
              label="POD received"
              checked={form.pod}
              onChange={(e) => setForm((f) => ({ ...f, pod: e.target.checked }))}
            />
            <TextInput
              label="Checkpoint location"
              placeholder="e.g. Kingston, ON"
              value={form.location}
              onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
            />
            <TextInput
              label="Tracking note"
              placeholder="Optional delivery or transit update"
              value={form.note}
              onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
            />
          </FormGrid>

          <div className="ff-actions-split">
            <div>
              {tracking ? (
                <button
                  type="button"
                  className="ff-btn-secondary"
                  onClick={() => openShipmentPdf(tracking)}
                >
                  View PDF
                </button>
              ) : null}
            </div>
            <FormActions
              onCancel={() => setTracking(null)}
              submitLabel={submitting ? 'Updating…' : 'Update status'}
              submitting={submitting}
            />
          </div>
        </form>

        <FormSection title="Status history" />
        {eventsLoading ? (
          <Spinner />
        ) : events.length === 0 ? (
          <div className="ff-muted">No status events recorded yet.</div>
        ) : (
          <div className="ff-timeline">
            {events.map((ev) => (
              <div key={ev.id} className="ff-timeline-item">
                <div>
                  <StatusTag status={ev.toStatus} />
                  {ev.location ? (
                    <span style={{ marginLeft: 8, fontWeight: 600 }}>
                      {ev.location}
                    </span>
                  ) : null}
                  {ev.note ? (
                    <div className="ff-muted" style={{ marginTop: 4 }}>
                      {ev.note}
                    </div>
                  ) : null}
                </div>
                <span className="ff-muted">
                  {new Date(ev.occurredAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </ModalDialog>
    </div>
  )
}
