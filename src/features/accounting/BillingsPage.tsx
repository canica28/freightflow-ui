import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../../shared/api'
import {
  Button,
  DataTable,
  FormActions,
  FormGrid,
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
import type { Billing, Load } from '../../shared/types'
import { formatCurrency } from '../../shared/utils'
import {
  createBilling,
  deleteBilling,
  listAccountingLoads,
  listBillings,
  updateBillingStatus,
} from './accountingApi'

const TYPE_OPTIONS: SelectOption[] = [
  { value: 'Invoice', label: 'Invoice' },
  { value: 'Credit Memo', label: 'Credit Memo' },
]

export function BillingsPage() {
  const [billings, setBillings] = useState<Billing[]>([])
  const [loads, setLoads] = useState<Load[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshTick, setRefreshTick] = useState(0)

  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState({
    loadId: '',
    billingType: 'Invoice',
    totalAmount: '',
    dueDate: '',
  })
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let cancelled = false
    Promise.all([listBillings(), listAccountingLoads()])
      .then(([bData, lData]) => {
        if (cancelled) return
        setBillings(bData)
        setLoads(lData)
        setError(null)
      })
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Unable to load billings.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [refreshTick])

  const activeBillings = billings.filter((b) => b.status !== 'Void')
  const totalBilled = activeBillings.reduce((s, b) => s + Number(b.totalAmount || 0), 0)
  const totalCollected = activeBillings.reduce((s, b) => s + Number(b.amountPaid || 0), 0)
  const totalBalance = activeBillings.reduce((s, b) => s + Number(b.balance || 0), 0)
  const openCount = activeBillings.filter((b) => b.status !== 'Paid').length

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    setSubmitError(null)
    setSubmitting(true)
    try {
      await createBilling({
        loadId: form.loadId,
        billingType: form.billingType,
        totalAmount: form.totalAmount ? Number(form.totalAmount) : undefined,
        dueDate: form.dueDate || undefined,
      })
      setModalOpen(false)
      setForm({ loadId: '', billingType: 'Invoice', totalAmount: '', dueDate: '' })
      setRefreshTick((t) => t + 1)
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : 'Failed to create billing.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleStatus(id: string, status: string) {
    try {
      await updateBillingStatus(id, status)
      setRefreshTick((t) => t + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update billing status.')
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteBilling(id)
      setBillings((prev) => prev.filter((b) => b.id !== id))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete billing.')
    }
  }

  const loadOptions: SelectOption[] = loads.map((l) => ({
    value: l.id,
    label: `${l.loadNumber || l.id} — ${l.customer} (${formatCurrency(l.revenue)})`,
  }))

  const columns: DataTableColumn<Billing>[] = [
    { key: 'billingNumber', header: 'Billing #', className: 'ff-link', render: (b) => b.billingNumber },
    {
      key: 'load',
      header: 'Load',
      render: (b) => (
        <Link to={`/loads/${b.loadId}`} className="ff-link" style={{ textDecoration: 'none' }}>
          {b.loadNumber || b.loadId}
        </Link>
      ),
    },
    { key: 'customer', header: 'Customer', render: (b) => b.customer },
    { key: 'billingType', header: 'Type', render: (b) => b.billingType },
    { key: 'billingDate', header: 'Billing Date', render: (b) => b.billingDate },
    { key: 'totalAmount', header: 'Total', render: (b) => formatCurrency(b.totalAmount, b.currency) },
    {
      key: 'balance',
      header: 'Balance',
      render: (b) => (
        <span className={b.balance > 0 ? 'ff-bad' : 'ff-good'}>
          {formatCurrency(b.balance, b.currency)}
        </span>
      ),
    },
    { key: 'status', header: 'Status', render: (b) => <StatusTag status={b.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (b) => (
        <div style={{ display: 'flex', gap: 6 }}>
          {b.status === 'Draft' ? (
            <button
              type="button"
              className="ff-btn-secondary"
              style={{ padding: '4px 9px', fontSize: 12 }}
              onClick={() => void handleStatus(b.id, 'Sent')}
            >
              Mark Sent
            </button>
          ) : null}
          {b.status !== 'Paid' && b.status !== 'Void' ? (
            <button
              type="button"
              className="ff-btn-primary"
              style={{ padding: '4px 9px', fontSize: 12 }}
              onClick={() => void handleStatus(b.id, 'Paid')}
            >
              Mark Paid
            </button>
          ) : null}
          <button
            type="button"
            className="ff-btn-danger"
            style={{ padding: '4px 9px', fontSize: 12 }}
            onClick={() => void handleDelete(b.id)}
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
        title="Billings (Accounts Receivable)"
        subtitle="Generate customer invoices from loads and track balances collected."
        action={<Button onClick={() => setModalOpen(true)}>+ Create Billing</Button>}
      />

      {error ? <Notice>{error}</Notice> : null}

      <div className="ff-metrics">
        <MetricCard label="Total billed" value={formatCurrency(totalBilled)} />
        <MetricCard label="Collected" value={formatCurrency(totalCollected)} />
        <MetricCard label="Outstanding balance" value={formatCurrency(totalBalance)} />
        <MetricCard label="Open invoices" value={openCount} />
      </div>

      <Panel
        title={loading ? 'Billings' : `${billings.length} ${billings.length === 1 ? 'billing' : 'billings'}`}
        action={loading ? <Spinner /> : undefined}
      >
        <DataTable
          columns={columns}
          data={billings}
          getRowKey={(b) => b.id}
          emptyMessage={
            loading ? 'Loading billings…' : 'No customer billings yet. Click "+ Create Billing" to invoice a load.'
          }
        />
      </Panel>

      <ModalDialog
        open={modalOpen}
        title="Create Customer Billing"
        subtitle="Invoice a customer for a load"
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
              onChange={(e) => {
                const selected = loads.find((l) => l.id === e.target.value)
                setForm((f) => ({
                  ...f,
                  loadId: e.target.value,
                  totalAmount: selected ? String(selected.revenue) : f.totalAmount,
                }))
              }}
            />
            <SelectInput
              label="Billing type"
              required
              options={TYPE_OPTIONS}
              value={form.billingType}
              onChange={(e) => setForm((f) => ({ ...f, billingType: e.target.value }))}
            />
            <TextInput
              label="Total amount (CAD)"
              type="number"
              min="0"
              step="0.01"
              required
              value={form.totalAmount}
              onChange={(e) => setForm((f) => ({ ...f, totalAmount: e.target.value }))}
            />
            <TextInput
              label="Due date"
              type="date"
              value={form.dueDate}
              onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
            />
          </FormGrid>
          <FormActions
            onCancel={() => setModalOpen(false)}
            submitLabel={submitting ? 'Creating…' : 'Create billing'}
            submitting={submitting}
          />
        </form>
      </ModalDialog>
    </div>
  )
}
