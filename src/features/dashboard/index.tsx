import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Button,
  DataTable,
  MetricCard,
  Notice,
  PageHeader,
  Panel,
  Spinner,
  StatusTag,
} from '../../shared/components'
import type { DataTableColumn } from '../../shared/components'
import { LOAD_STATUSES } from '../../shared/types'
import type { Load } from '../../shared/types'
import { calculateLoadMargin, formatCurrency } from '../../shared/utils'
import { listDashboardLoads } from './dashboardApi'

export function DashboardPage() {
  const navigate = useNavigate()
  const [loads, setLoads] = useState<Load[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [refreshTick, setRefreshTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    listDashboardLoads()
      .then((loadsData) => {
        if (cancelled) return
        setLoads(loadsData)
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
    { key: 'carrier', header: 'Carrier', render: (l) => l.carrier || 'Unassigned' },
    { key: 'status', header: 'Status', render: (l) => <StatusTag status={l.status} /> },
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
        title="Operations overview"
        subtitle="Manage your freight business in one workspace."
        action={<Button onClick={() => navigate('/loads/new')}>+ New load</Button>}
      />

      {loadError ? (
        <Notice>
          <span>{loadError} </span>
          <button type="button" className="ff-btn-secondary" onClick={retryFetch}>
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
          onRowClick={(l) => navigate(`/loads/${l.id}`)}
          emptyMessage={
            loading
              ? 'Loading loads…'
              : 'No loads yet. Click "+ New load" to create one.'
          }
        />
      </Panel>
    </div>
  )
}
