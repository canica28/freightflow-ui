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
import type { CustomerQuote, Load } from '../../shared/types'
import { formatCurrency } from '../../shared/utils'
import {
  acceptCustomerQuote,
  createCustomerQuote,
  declineCustomerQuote,
  deleteCustomerQuote,
  listCustomerQuotes,
  listQuoteLoads,
} from './quotesApi'

const PRICING_OPTIONS: SelectOption[] = [
  { value: 'Spot', label: 'Spot' },
  { value: 'Contract', label: 'Contract' },
]

export function CustomerQuotesPage() {
  const [quotes, setQuotes] = useState<CustomerQuote[]>([])
  const [loads, setLoads] = useState<Load[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshTick, setRefreshTick] = useState(0)

  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState({
    loadId: '',
    pricingType: 'Spot',
    totalAmount: '',
    contactName: '',
  })
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let cancelled = false
    Promise.all([listCustomerQuotes(), listQuoteLoads()])
      .then(([qData, lData]) => {
        if (cancelled) return
        setQuotes(qData)
        setLoads(lData)
        setError(null)
      })
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Unable to load customer quotes.')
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
      await createCustomerQuote({
        loadId: form.loadId,
        pricingType: form.pricingType,
        totalAmount: Number(form.totalAmount || 0),
        contactName: form.contactName.trim() || undefined,
      })
      setModalOpen(false)
      setForm({ loadId: '', pricingType: 'Spot', totalAmount: '', contactName: '' })
      setRefreshTick((t) => t + 1)
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : 'Failed to create quote.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleAccept(id: string) {
    try {
      await acceptCustomerQuote(id)
      setRefreshTick((t) => t + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to accept quote.')
    }
  }

  async function handleDecline(id: string) {
    try {
      await declineCustomerQuote(id)
      setRefreshTick((t) => t + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to decline quote.')
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteCustomerQuote(id)
      setQuotes((prev) => prev.filter((q) => q.id !== id))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete quote.')
    }
  }

  const loadOptions: SelectOption[] = loads.map((l) => ({
    value: l.id,
    label: `${l.loadNumber || l.id} — ${l.customer} (${l.origin || '—'} → ${l.destination || '—'})`,
  }))

  const columns: DataTableColumn<CustomerQuote>[] = [
    { key: 'quoteNumber', header: 'Customer Quote', className: 'ff-link', render: (q) => q.quoteNumber },
    {
      key: 'load',
      header: 'Load',
      render: (q) => (
        <Link to={`/loads/${q.loadId}`} className="ff-link" style={{ textDecoration: 'none' }}>
          {q.loadNumber || q.loadId}
        </Link>
      ),
    },
    { key: 'customer', header: 'Customer', render: (q) => q.customer },
    { key: 'status', header: 'Status', render: (q) => <StatusTag status={q.status} /> },
    { key: 'pricingType', header: 'Pricing', render: (q) => q.pricingType },
    { key: 'quoteDate', header: 'Quote Date', render: (q) => q.quoteDate },
    {
      key: 'totalAmount',
      header: 'Customer Total',
      render: (q) => formatCurrency(q.totalAmount, q.currency || 'CAD'),
    },
    { key: 'contactName', header: 'Customer Contact', render: (q) => q.contactName || '—' },
    {
      key: 'actions',
      header: 'Actions',
      render: (q) => (
        <div style={{ display: 'flex', gap: 6 }}>
          {q.status === 'Pending' ? (
            <>
              <button
                type="button"
                className="ff-btn-primary"
                style={{ padding: '4px 9px', fontSize: 12 }}
                onClick={() => void handleAccept(q.id)}
              >
                Accept
              </button>
              <button
                type="button"
                className="ff-btn-secondary"
                style={{ padding: '4px 9px', fontSize: 12 }}
                onClick={() => void handleDecline(q.id)}
              >
                Decline
              </button>
            </>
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
        title="Customer Quotes"
        subtitle="Create and accept customer freight quotes. Accepting a quote updates the load's customer rate."
        action={<Button onClick={() => setModalOpen(true)}>+ New Customer Quote</Button>}
      />

      {error ? <Notice>{error}</Notice> : null}

      <Panel
        title={loading ? 'Customer Quotes' : `${quotes.length} ${quotes.length === 1 ? 'quote' : 'quotes'}`}
        action={loading ? <Spinner /> : undefined}
      >
        <DataTable
          columns={columns}
          data={quotes}
          getRowKey={(q) => q.id}
          emptyMessage={
            loading ? 'Loading customer quotes…' : 'No customer quotes yet. Click "+ New Customer Quote" to create one.'
          }
        />
      </Panel>

      <ModalDialog
        open={modalOpen}
        title="New Customer Quote"
        subtitle="Quote a customer rate for an existing load"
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
              label="Pricing type"
              required
              options={PRICING_OPTIONS}
              value={form.pricingType}
              onChange={(e) => setForm((f) => ({ ...f, pricingType: e.target.value }))}
            />
            <TextInput
              label="Quote total (CAD)"
              type="number"
              min="0"
              step="0.01"
              required
              value={form.totalAmount}
              onChange={(e) => setForm((f) => ({ ...f, totalAmount: e.target.value }))}
            />
            <TextInput
              label="Customer contact"
              placeholder="Optional override"
              value={form.contactName}
              onChange={(e) => setForm((f) => ({ ...f, contactName: e.target.value }))}
            />
          </FormGrid>
          <FormActions
            onCancel={() => setModalOpen(false)}
            submitLabel={submitting ? 'Saving…' : 'Save quote'}
            submitting={submitting}
          />
        </form>
      </ModalDialog>
    </div>
  )
}
