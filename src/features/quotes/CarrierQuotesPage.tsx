import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../../shared/api'
import {
  Button,
  DataTable,
  FormActions,
  FormGrid,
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
import type { Carrier, CarrierQuote, Load } from '../../shared/types'
import { formatCurrency } from '../../shared/utils'
import {
  createCarrierQuote,
  deleteCarrierQuote,
  listCarrierQuotes,
  listQuoteCarriers,
  listQuoteLoads,
  tenderCarrierQuote,
} from './quotesApi'

const NETWORK_OPTIONS: SelectOption[] = [
  { value: 'Private', label: 'Private Carrier Network' },
  { value: 'Public', label: 'Public Network' },
]

export function CarrierQuotesPage() {
  const [quotes, setQuotes] = useState<CarrierQuote[]>([])
  const [loads, setLoads] = useState<Load[]>([])
  const [carriers, setCarriers] = useState<Carrier[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshTick, setRefreshTick] = useState(0)

  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState({
    loadId: '',
    carrierId: '',
    carrierTotal: '',
    estimatedTransitDays: '',
    networkType: 'Private',
  })
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let cancelled = false
    Promise.all([listCarrierQuotes(), listQuoteLoads(), listQuoteCarriers()])
      .then(([qData, lData, cData]) => {
        if (cancelled) return
        setQuotes(qData)
        setLoads(lData)
        setCarriers(cData)
        setError(null)
      })
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Unable to load carrier quotes.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [refreshTick])

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    setSubmitError(null)
    setSubmitting(true)
    try {
      await createCarrierQuote({
        loadId: form.loadId,
        carrierId: form.carrierId,
        carrierTotal: Number(form.carrierTotal || 0),
        estimatedTransitDays: form.estimatedTransitDays
          ? Number(form.estimatedTransitDays)
          : null,
        networkType: form.networkType,
      })
      setModalOpen(false)
      setForm({
        loadId: '',
        carrierId: '',
        carrierTotal: '',
        estimatedTransitDays: '',
        networkType: 'Private',
      })
      setRefreshTick((t) => t + 1)
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : 'Failed to add carrier quote.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleTender(id: string) {
    setError(null)
    try {
      await tenderCarrierQuote(id)
      setRefreshTick((t) => t + 1)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to tender carrier quote.')
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteCarrierQuote(id)
      setQuotes((prev) => prev.filter((q) => q.id !== id))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete carrier quote.')
    }
  }

  const loadOptions: SelectOption[] = loads.map((l) => ({
    value: l.id,
    label: `${l.loadNumber || l.id} — ${l.customer} (${l.origin || '—'} → ${l.destination || '—'})`,
  }))
  const carrierOptions: SelectOption[] = carriers.map((c) => ({
    value: c.id,
    label: c.equipment ? `${c.name} (${c.equipment})` : c.name,
  }))

  const columns: DataTableColumn<CarrierQuote>[] = [
    { key: 'quoteNumber', header: 'Carrier Quote', className: 'ff-link', render: (q) => q.quoteNumber },
    {
      key: 'load',
      header: 'Load',
      render: (q) => (
        <Link to={`/loads/${q.loadId}`} className="ff-link" style={{ textDecoration: 'none' }}>
          {q.loadNumber || q.loadId}
        </Link>
      ),
    },
    {
      key: 'accepted',
      header: 'Accepted',
      render: (q) =>
        q.accepted ? <StatusTag status="Accepted" /> : <span className="ff-muted">—</span>,
    },
    {
      key: 'carrier',
      header: 'Carrier Service',
      render: (q) =>
        q.carrierEquipment ? `${q.carrier} (${q.carrierEquipment})` : q.carrier,
    },
    { key: 'networkType', header: 'Network', render: (q) => q.networkType },
    {
      key: 'carrierTotal',
      header: 'Carrier Total ↑',
      render: (q) => <strong>{formatCurrency(q.carrierTotal, q.currency || 'CAD')}</strong>,
    },
    {
      key: 'transit',
      header: 'Est. Transit',
      render: (q) => (q.estimatedTransitDays ? `${q.estimatedTransitDays} d` : '—'),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (q) => (
        <div style={{ display: 'flex', gap: 6 }}>
          {!q.accepted ? (
            <button
              type="button"
              className="ff-btn-primary"
              style={{ padding: '4px 10px', fontSize: 12 }}
              onClick={() => void handleTender(q.id)}
            >
              Tender
            </button>
          ) : null}
          <button
            type="button"
            className="ff-btn-danger"
            style={{ padding: '4px 9px', fontSize: 12 }}
            onClick={() => void handleDelete(q.id)}
          >
            Delete
          </button>
        </div>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Carrier Quotes"
        subtitle="Compare carrier bids sorted by Carrier Total and tender the winning quote to assign the load."
        action={<Button onClick={() => setModalOpen(true)}>+ Add Carrier Quote</Button>}
      />

      {error ? <Notice>{error}</Notice> : null}

      <Panel
        title={
          loading
            ? 'Carrier Quotes'
            : `${quotes.length} ${quotes.length === 1 ? 'quote' : 'quotes'} · Sorted by Carrier Total`
        }
        action={loading ? <Spinner /> : undefined}
      >
        <DataTable
          columns={columns}
          data={quotes}
          getRowKey={(q) => q.id}
          emptyMessage={
            loading ? 'Loading carrier quotes…' : 'No carrier quotes yet. Click "+ Add Carrier Quote" to compare bids.'
          }
        />
      </Panel>

      <ModalDialog
        open={modalOpen}
        title="Add Carrier Quote"
        subtitle="Record a carrier bid from your private or public network"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={(e) => void handleCreate(e)}>
          {submitError ? (
            <div className="ff-field-error" style={{ marginBottom: 14 }}>
              {submitError}
            </div>
          ) : null}
          <FormGrid>
            <SelectInput
              label="Load"
              required
              placeholder="Select load"
              options={loadOptions}
              value={form.loadId}
              onChange={(e) => setForm((f) => ({ ...f, loadId: e.target.value }))}
            />
            <SelectInput
              label="Carrier"
              required
              placeholder="Select active carrier"
              options={carrierOptions}
              value={form.carrierId}
              onChange={(e) => setForm((f) => ({ ...f, carrierId: e.target.value }))}
            />
            <TextInput
              label="Carrier total (CAD)"
              type="number"
              min="0"
              step="0.01"
              required
              value={form.carrierTotal}
              onChange={(e) => setForm((f) => ({ ...f, carrierTotal: e.target.value }))}
            />
            <TextInput
              label="Estimated transit (days)"
              type="number"
              min="1"
              step="1"
              value={form.estimatedTransitDays}
              onChange={(e) =>
                setForm((f) => ({ ...f, estimatedTransitDays: e.target.value }))
              }
            />
            <SelectInput
              label="Network"
              required
              options={NETWORK_OPTIONS}
              value={form.networkType}
              onChange={(e) => setForm((f) => ({ ...f, networkType: e.target.value }))}
            />
          </FormGrid>
          <FormActions
            onCancel={() => setModalOpen(false)}
            submitLabel={submitting ? 'Saving…' : 'Save carrier quote'}
            submitting={submitting}
          />
        </form>
      </ModalDialog>
    </div>
  )
}
