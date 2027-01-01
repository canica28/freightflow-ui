import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../app/auth/useAuth'
import { ApiError } from '../../shared/api'
import {
  Button,
  DataTable,
  FormGrid,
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
import { LOAD_STATUSES } from '../../shared/types'
import type { Carrier, Employee, Load, LoadStatus } from '../../shared/types'
import {
  calculateLoadMargin,
  formatContactNumber,
  formatCurrency,
  formatScheduleWindow,
} from '../../shared/utils'
import { assignCarrier, listLoadCarriers, listLoadOwners, listLoads } from './loadsApi'
import type { AssignCarrierPayload } from './loadsApi'

export function LoadsPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { isAdmin } = useAuth()

  const [loads, setLoads] = useState<Load[]>([])
  const [carriers, setCarriers] = useState<Carrier[]>([])
  const [owners, setOwners] = useState<Employee[]>([])
  const [ownerFilter, setOwnerFilter] = useState('')
  const [search, setSearch] = useState(() => searchParams.get('q') ?? '')
  const [selectedStatuses, setSelectedStatuses] = useState<LoadStatus[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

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

  const fetchLoads = useCallback(
    async (query: string, statuses: LoadStatus[], createdById: string) => {
      setLoading(true)
      setLoadError(null)
      try {
        const data = await listLoads(query, statuses, createdById || undefined)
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
    },
    [],
  )

  function toggleStatusFilter(status: LoadStatus) {
    setSelectedStatuses((prev) =>
      prev.includes(status) ? prev.filter((s) => s !== status) : [...prev, status],
    )
  }

  useEffect(() => {
    void listLoadCarriers().then(setCarriers).catch(() => {})
  }, [])

  useEffect(() => {
    if (!isAdmin) return
    void listLoadOwners().then(setOwners).catch(() => {})
  }, [isAdmin])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchLoads(search, selectedStatuses, ownerFilter)
    }, 200)
    return () => window.clearTimeout(timer)
  }, [search, selectedStatuses, ownerFilter, fetchLoads])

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

  const activeCarrierOptions: SelectOption[] = carriers
    .filter((c) => c.active !== false)
    .map((c) => ({ value: c.id, label: c.name }))

  const assignLiveMargin = assigningLoad
    ? formatCurrency(
        Number(assigningLoad.revenue || 0) -
          Number(assignForm.cost || 0) -
          Number(assignForm.extra || 0),
      )
    : '—'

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
    { key: 'customer', header: 'Customer', render: (l) => l.customer },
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
    { key: 'status', header: 'Status', render: (l) => <StatusTag status={l.status} /> },
    { key: 'createdBy', header: 'Added By', render: (l) => l.createdByName || '—' },
    { key: 'revenue', header: 'Customer rate', render: (l) => formatCurrency(l.revenue) },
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
        action={<Button onClick={() => navigate('/loads/new')}>+ New Load</Button>}
      />

      <div
        className="ff-toolbar"
        style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}
      >
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input
            className="ff-input"
            type="search"
            placeholder="Search ID, customer, carrier, driver or route"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search loads"
          />
          {isAdmin ? (
            <select
              className="ff-select"
              style={{ width: 'auto', minWidth: 210 }}
              aria-label="Filter by operation manager"
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
            >
              <option value="">All employees</option>
              {owners.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.fullName}
                </option>
              ))}
            </select>
          ) : null}
        </div>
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
            onClick={() => void fetchLoads(search, selectedStatuses, ownerFilter)}
          >
            Retry
          </button>
        </Notice>
      ) : null}

      <Panel
        title={
          loading
            ? 'Loads'
            : `${loads.length} ${loads.length === 1 ? 'record' : 'records'}`
        }
        action={loading ? <Spinner /> : undefined}
      >
        <DataTable
          columns={columns}
          data={loads}
          getRowKey={(l) => l.id}
          onRowClick={(l) => navigate(`/loads/${l.id}`)}
          emptyMessage={
            loading
              ? 'Loading loads…'
              : search.trim() || selectedStatuses.length > 0
                ? 'No loads match your filters.'
                : 'No loads yet. Click "+ New Load" to create one.'
          }
        />
      </Panel>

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
