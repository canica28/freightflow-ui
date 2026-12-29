import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError } from '../../shared/api'
import {
  DataTable,
  FormActions,
  FormGrid,
  MarginSummary,
  MetricCard,
  ModalDialog,
  Notice,
  PageHeader,
  Panel,
  Spinner,
  StatusTag,
  TextInput,
} from '../../shared/components'
import type { DataTableColumn } from '../../shared/components'
import type { Load } from '../../shared/types'
import {
  calculateLoadMargin,
  calculateMarginPercent,
  formatCurrency,
} from '../../shared/utils'
import { getFinanceSummary, updateLoadRates } from './financeApi'
import type { FinanceSummary } from './financeApi'

const EMPTY_SUMMARY: FinanceSummary = {
  assignedLoadCount: 0,
  assignedRevenue: 0,
  carrierCosts: 0,
  directCosts: 0,
  grossMargin: 0,
  marginPercent: 0,
  loads: [],
}

export function FinancePage() {
  const [summary, setSummary] = useState<FinanceSummary>(EMPTY_SUMMARY)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [refreshTick, setRefreshTick] = useState(0)

  const [editing, setEditing] = useState<Load | null>(null)
  const [ratesForm, setRatesForm] = useState({ revenue: '0', cost: '0', extra: '0' })
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let cancelled = false
    getFinanceSummary()
      .then((data) => {
        if (cancelled) return
        setSummary(data)
        setLoadError(null)
      })
      .catch((err) => {
        if (cancelled) return
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Unable to load financial overview. Make sure freightflow-api is running.',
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

  function openRateModal(load: Load) {
    setEditing(load)
    setRatesForm({
      revenue: String(load.revenue ?? 0),
      cost: String(load.cost ?? 0),
      extra: String(load.extra ?? 0),
    })
    setSubmitError(null)
  }

  async function handleRatesSubmit(e: FormEvent) {
    e.preventDefault()
    if (!editing) return
    setSubmitError(null)
    setSubmitting(true)
    try {
      await updateLoadRates(editing.id, {
        revenue: Number(ratesForm.revenue || 0),
        cost: Number(ratesForm.cost || 0),
        extra: Number(ratesForm.extra || 0),
      })
      setEditing(null)
      setRefreshTick((t) => t + 1)
    } catch (err) {
      setSubmitError(
        err instanceof ApiError ? err.message : 'Failed to update rates.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const liveRates = {
    revenue: Number(ratesForm.revenue || 0),
    cost: Number(ratesForm.cost || 0),
    extra: Number(ratesForm.extra || 0),
  }
  const liveMargin = calculateLoadMargin(liveRates)
  const liveMarginPct = calculateMarginPercent(liveRates)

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
      key: 'cost',
      header: 'Carrier rate',
      render: (l) => formatCurrency(l.cost),
    },
    {
      key: 'extra',
      header: 'Direct costs',
      render: (l) => formatCurrency(l.extra),
    },
    {
      key: 'margin',
      header: 'Est. margin',
      render: (l) => {
        const margin = calculateLoadMargin(l)
        const pct = calculateMarginPercent(l)
        return (
          <span className={margin < 0 ? 'ff-bad' : 'ff-good'}>
            {formatCurrency(margin)} ({pct.toFixed(1)}%)
          </span>
        )
      },
    },
  ]

  return (
    <div>
      <PageHeader
        title="Financial overview"
        subtitle="Estimated gross margin in CAD — not an accounting ledger."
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
        <MetricCard
          label="Assigned revenue"
          value={formatCurrency(summary.assignedRevenue)}
        />
        <MetricCard
          label="Carrier costs"
          value={formatCurrency(summary.carrierCosts)}
        />
        <MetricCard
          label="Direct costs"
          value={formatCurrency(summary.directCosts)}
        />
        <MetricCard
          label="Gross margin"
          value={formatCurrency(summary.grossMargin)}
          subtitle={`${Number(summary.marginPercent || 0).toFixed(1)}% margin`}
        />
      </div>

      <Panel
        title="Assigned load profitability"
        action={loading ? <Spinner /> : undefined}
      >
        <DataTable
          columns={columns}
          data={summary.loads}
          getRowKey={(l) => l.id}
          onRowClick={openRateModal}
          emptyMessage={
            loading
              ? 'Loading financial data…'
              : 'No assigned loads yet. Assign a carrier to a load to track profitability.'
          }
        />
      </Panel>

      <ModalDialog
        open={Boolean(editing)}
        title={
          editing
            ? `Rates & margin — ${editing.loadNumber || editing.id}`
            : 'Rates & margin'
        }
        subtitle={
          editing
            ? `${editing.customer} · ${editing.carrier || 'Unassigned'}`
            : undefined
        }
        onClose={() => setEditing(null)}
      >
        <form onSubmit={(e) => void handleRatesSubmit(e)}>
          {submitError ? (
            <div className="ff-field-error" style={{ marginBottom: 14 }}>
              {submitError}
            </div>
          ) : null}

          <FormGrid>
            <TextInput
              label="Customer rate (CAD)"
              type="number"
              min="0"
              step="0.01"
              required
              value={ratesForm.revenue}
              onChange={(e) =>
                setRatesForm((f) => ({ ...f, revenue: e.target.value }))
              }
            />
            <TextInput
              label="Carrier rate (CAD)"
              type="number"
              min="0"
              step="0.01"
              required
              value={ratesForm.cost}
              onChange={(e) =>
                setRatesForm((f) => ({ ...f, cost: e.target.value }))
              }
            />
            <TextInput
              label="Additional direct costs (CAD)"
              type="number"
              min="0"
              step="0.01"
              required
              value={ratesForm.extra}
              onChange={(e) =>
                setRatesForm((f) => ({ ...f, extra: e.target.value }))
              }
            />
          </FormGrid>

          <MarginSummary
            label="Estimated gross margin"
            value={`${formatCurrency(liveMargin)} (${liveMarginPct.toFixed(1)}%)`}
          />

          <FormActions
            onCancel={() => setEditing(null)}
            submitLabel={submitting ? 'Saving…' : 'Update rates'}
            submitting={submitting}
          />
        </form>
      </ModalDialog>
    </div>
  )
}
