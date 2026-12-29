import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../../shared/api'
import {
  Button,
  ChevronPath,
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
import type { Load, Payable } from '../../shared/types'
import { formatCurrency } from '../../shared/utils'
import {
  createPayable,
  deletePayable,
  getPayableDocumentUrl,
  getPayableRateConfirmUrl,
  listAccountingLoads,
  listPayableLoadDocuments,
  listPayables,
  updatePayable,
} from './accountingApi'
import type { LoadDocRef } from './accountingApi'

const SETTLEMENT_STEPS = [
  'Pending',
  'Documents Requested',
  'Documents Received',
  'Approved for Payment',
  'Paid',
] as const

const VARIANCE_REASON_OPTIONS: SelectOption[] = [
  { value: '', label: 'None' },
  { value: 'Detention', label: 'Detention' },
  { value: 'Layover', label: 'Layover' },
  { value: 'Fuel Surcharge', label: 'Fuel Surcharge' },
  { value: 'Accessorial', label: 'Accessorial' },
  { value: 'Rate Discrepancy', label: 'Rate Discrepancy' },
]

export function PayablesPage() {
  const [payables, setPayables] = useState<Payable[]>([])
  const [loads, setLoads] = useState<Load[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshTick, setRefreshTick] = useState(0)

  const [createOpen, setCreateOpen] = useState(false)
  const [createForm, setCreateForm] = useState({
    loadId: '',
    vendorInvoiceNumber: '',
    vendorInvoiceDate: '',
    settlementTotal: '',
  })

  const [activePayable, setActivePayable] = useState<Payable | null>(null)
  const [docs, setDocs] = useState<LoadDocRef[]>([])
  const [editForm, setEditForm] = useState({
    settlementStatus: 'Pending',
    vendorInvoiceNumber: '',
    vendorInvoiceDate: '',
    paymentTerms: 'Net 30',
    settlementTotal: '0',
    varianceReason: '',
    varianceDescription: '',
  })
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let cancelled = false
    Promise.all([listPayables(), listAccountingLoads()])
      .then(([pData, lData]) => {
        if (cancelled) return
        setPayables(pData)
        setLoads(lData.filter((l) => Boolean(l.carrierId)))
        setError(null)
      })
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Unable to load payables.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [refreshTick])

  function openSettlementConsole(payable: Payable) {
    setActivePayable(payable)
    setEditForm({
      settlementStatus: payable.settlementStatus,
      vendorInvoiceNumber: payable.vendorInvoiceNumber ?? '',
      vendorInvoiceDate: payable.vendorInvoiceDate ?? '',
      paymentTerms: payable.paymentTerms ?? 'Net 30',
      settlementTotal: String(payable.settlementTotal ?? 0),
      varianceReason: payable.varianceReason ?? '',
      varianceDescription: payable.varianceDescription ?? '',
    })
    setSubmitError(null)
    setDocs([])
    void listPayableLoadDocuments(payable.loadId)
      .then(setDocs)
      .catch(() => setDocs([]))
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    setSubmitError(null)
    setSubmitting(true)
    try {
      await createPayable({
        loadId: createForm.loadId,
        vendorInvoiceNumber: createForm.vendorInvoiceNumber.trim() || undefined,
        vendorInvoiceDate: createForm.vendorInvoiceDate || undefined,
        settlementTotal: createForm.settlementTotal
          ? Number(createForm.settlementTotal)
          : undefined,
      })
      setCreateOpen(false)
      setCreateForm({
        loadId: '',
        vendorInvoiceNumber: '',
        vendorInvoiceDate: '',
        settlementTotal: '',
      })
      setRefreshTick((t) => t + 1)
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : 'Failed to create payable.')
    } finally {
      setSubmitting(false)
    }
  }

  async function saveSettlement(nextStatus?: string) {
    if (!activePayable) return
    setSubmitError(null)
    setSubmitting(true)
    const targetStatus = nextStatus ?? editForm.settlementStatus
    try {
      const updated = await updatePayable(activePayable.id, {
        settlementStatus: targetStatus,
        vendorInvoiceNumber: editForm.vendorInvoiceNumber.trim() || null,
        vendorInvoiceDate: editForm.vendorInvoiceDate || null,
        paymentTerms: editForm.paymentTerms.trim() || 'Net 30',
        settlementTotal: Number(editForm.settlementTotal || 0),
        varianceReason: editForm.varianceReason || null,
        varianceDescription: editForm.varianceDescription.trim() || null,
      })
      setActivePayable(updated)
      setEditForm((f) => ({ ...f, settlementStatus: updated.settlementStatus }))
      setPayables((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : 'Failed to update settlement.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(id: string) {
    try {
      await deletePayable(id)
      setPayables((prev) => prev.filter((p) => p.id !== id))
      if (activePayable?.id === id) setActivePayable(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete payable.')
    }
  }

  const assignedLoadOptions: SelectOption[] = loads.map((l) => ({
    value: l.id,
    label: `${l.loadNumber || l.id} — ${l.carrier} (${formatCurrency(Number(l.cost) + Number(l.extra))})`,
  }))

  const liveVariance = activePayable
    ? Number(editForm.settlementTotal || 0) - Number(activePayable.agreedTotal || 0)
    : 0
  const currentIdx = activePayable
    ? SETTLEMENT_STEPS.indexOf(editForm.settlementStatus as (typeof SETTLEMENT_STEPS)[number])
    : -1
  const nextSettlementStep =
    currentIdx >= 0 && currentIdx < SETTLEMENT_STEPS.length - 1
      ? SETTLEMENT_STEPS[currentIdx + 1]
      : null

  const columns: DataTableColumn<Payable>[] = [
    { key: 'payableNumber', header: 'Payable #', className: 'ff-link', render: (p) => p.payableNumber },
    {
      key: 'load',
      header: 'Load',
      render: (p) => (
        <Link
          to={`/loads/${p.loadId}`}
          className="ff-link"
          style={{ textDecoration: 'none' }}
          onClick={(e) => e.stopPropagation()}
        >
          {p.loadNumber || p.loadId}
        </Link>
      ),
    },
    { key: 'carrier', header: 'Vendor / Carrier', render: (p) => p.carrier },
    { key: 'invoice', header: 'Vendor Invoice #', render: (p) => p.vendorInvoiceNumber || '—' },
    { key: 'agreed', header: 'Agreed Total', render: (p) => formatCurrency(p.agreedTotal, p.currency) },
    { key: 'settled', header: 'Settlement Total', render: (p) => formatCurrency(p.settlementTotal, p.currency) },
    {
      key: 'variance',
      header: 'Variance',
      render: (p) => (
        <span className={p.variance !== 0 ? 'ff-bad' : 'ff-good'}>
          {formatCurrency(p.variance, p.currency)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Settlement Status',
      render: (p) => <StatusTag status={p.settlementStatus} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (p) => (
        <button
          type="button"
          className="ff-btn-danger"
          style={{ padding: '4px 9px', fontSize: 12 }}
          onClick={(e) => {
            e.stopPropagation()
            void handleDelete(p.id)
          }}
        >
          Delete
        </button>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Payables & Settlement Console"
        subtitle="Audit carrier invoices, track settlement variances, and approve carrier payments."
        action={<Button onClick={() => setCreateOpen(true)}>+ Create Payable</Button>}
      />

      {error ? <Notice>{error}</Notice> : null}

      <Panel
        title={loading ? 'Payables' : `${payables.length} ${payables.length === 1 ? 'payable' : 'payables'}`}
        action={loading ? <Spinner /> : undefined}
      >
        <DataTable
          columns={columns}
          data={payables}
          getRowKey={(p) => p.id}
          onRowClick={openSettlementConsole}
          emptyMessage={
            loading
              ? 'Loading payables…'
              : 'No carrier payables yet. Click "+ Create Payable" to start settlement for an assigned load.'
          }
        />
      </Panel>

      <ModalDialog
        open={createOpen}
        title="Create Carrier Payable"
        subtitle="Create a settlement record for an assigned load"
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={(e) => void handleCreate(e)}>
          {submitError ? (
            <div className="ff-field-error" style={{ marginBottom: 14 }}>
              {submitError}
            </div>
          ) : null}
          <FormGrid>
            <SelectInput
              label="Assigned Load"
              required
              placeholder="Select assigned load"
              options={assignedLoadOptions}
              value={createForm.loadId}
              onChange={(e) => {
                const selected = loads.find((l) => l.id === e.target.value)
                setCreateForm((f) => ({
                  ...f,
                  loadId: e.target.value,
                  settlementTotal: selected
                    ? String(Number(selected.cost) + Number(selected.extra))
                    : f.settlementTotal,
                }))
              }}
            />
            <TextInput
              label="Vendor invoice number"
              placeholder="e.g. 9949949"
              value={createForm.vendorInvoiceNumber}
              onChange={(e) =>
                setCreateForm((f) => ({ ...f, vendorInvoiceNumber: e.target.value }))
              }
            />
            <TextInput
              label="Vendor invoice date"
              type="date"
              value={createForm.vendorInvoiceDate}
              onChange={(e) =>
                setCreateForm((f) => ({ ...f, vendorInvoiceDate: e.target.value }))
              }
            />
            <TextInput
              label="Vendor settlement total (CAD)"
              type="number"
              min="0"
              step="0.01"
              required
              value={createForm.settlementTotal}
              onChange={(e) =>
                setCreateForm((f) => ({ ...f, settlementTotal: e.target.value }))
              }
            />
          </FormGrid>
          <FormActions
            onCancel={() => setCreateOpen(false)}
            submitLabel={submitting ? 'Creating…' : 'Create payable'}
            submitting={submitting}
          />
        </form>
      </ModalDialog>

      <ModalDialog
        open={Boolean(activePayable)}
        title={
          activePayable
            ? `Settlement Console — ${activePayable.payableNumber}`
            : 'Settlement Console'
        }
        subtitle={
          activePayable
            ? `${activePayable.carrier} · Load ${activePayable.loadNumber || activePayable.loadId} · Agreed ${formatCurrency(activePayable.agreedTotal)}`
            : undefined
        }
        onClose={() => setActivePayable(null)}
      >
        {activePayable ? (
          <div>
            <ChevronPath
              steps={SETTLEMENT_STEPS}
              currentStep={
                editForm.settlementStatus as (typeof SETTLEMENT_STEPS)[number]
              }
              onSelectStep={(s) => void saveSettlement(s)}
              onAdvance={
                nextSettlementStep
                  ? () => void saveSettlement(nextSettlementStep)
                  : undefined
              }
              advanceLabel={
                nextSettlementStep ? `Mark ${nextSettlementStep}` : undefined
              }
              busy={submitting}
            />

            <form
              onSubmit={(e) => {
                e.preventDefault()
                void saveSettlement()
              }}
            >
              {submitError ? (
                <div className="ff-field-error" style={{ marginBottom: 14 }}>
                  {submitError}
                </div>
              ) : null}

              <FormSection title="Vendor Invoice Summary" />
              <FormGrid>
                <TextInput
                  label="Vendor invoice number"
                  value={editForm.vendorInvoiceNumber}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, vendorInvoiceNumber: e.target.value }))
                  }
                />
                <TextInput
                  label="Vendor invoice date"
                  type="date"
                  value={editForm.vendorInvoiceDate}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, vendorInvoiceDate: e.target.value }))
                  }
                />
                <TextInput
                  label="Vendor payment terms"
                  value={editForm.paymentTerms}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, paymentTerms: e.target.value }))
                  }
                />
                <TextInput
                  label="Vendor settlement total (CAD)"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={editForm.settlementTotal}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, settlementTotal: e.target.value }))
                  }
                />
                <SelectInput
                  label="Variance reason"
                  options={VARIANCE_REASON_OPTIONS}
                  value={editForm.varianceReason}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, varianceReason: e.target.value }))
                  }
                />
                <TextInput
                  label="Variance description"
                  placeholder="Explain any difference from agreed rate"
                  value={editForm.varianceDescription}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, varianceDescription: e.target.value }))
                  }
                />
              </FormGrid>

              <div className="ff-margin">
                <span>Vendor Settlement Variance (vs. Agreed {formatCurrency(activePayable.agreedTotal)})</span>
                <strong className={liveVariance !== 0 ? 'ff-bad' : 'ff-good'}>
                  {formatCurrency(liveVariance)}
                </strong>
              </div>

              <FormActions
                onCancel={() => setActivePayable(null)}
                submitLabel={submitting ? 'Saving…' : 'Save settlement'}
                submitting={submitting}
              />
            </form>

            <FormSection title="Load Documents" />
            <div style={{ display: 'flex', gap: 10, marginBottom: 10 }}>
              <a
                href={getPayableRateConfirmUrl(activePayable.loadId)}
                target="_blank"
                rel="noopener noreferrer"
                className="ff-link"
              >
                Rate Confirmation PDF ↗
              </a>
              <Link to={`/loads/${activePayable.loadId}`} className="ff-link">
                Open Load Workspace ↗
              </Link>
            </div>
            {docs.length === 0 ? (
              <div className="ff-muted">
                No uploaded POD / invoice paperwork on this load yet.
              </div>
            ) : (
              <div className="ff-timeline">
                {docs.map((d) => (
                  <div key={d.id} className="ff-timeline-item">
                    <div>
                      <StatusTag status={d.documentType} />{' '}
                      <a
                        href={getPayableDocumentUrl(activePayable.loadId, d.id)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ff-link"
                        style={{ marginLeft: 6 }}
                      >
                        {d.fileName}
                      </a>
                    </div>
                    <span className="ff-muted">
                      {new Date(d.uploadedAt).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </ModalDialog>
    </div>
  )
}
