import { useEffect, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ApiError } from '../../shared/api'
import {
  Button,
  CheckboxField,
  ChevronPath,
  CollapsibleSection,
  ConfirmDialog,
  FormActions,
  FormGrid,
  Notice,
  RecordHeader,
  SelectInput,
  Spinner,
  StatusTag,
  TabBar,
  TextInput,
} from '../../shared/components'
import type { SelectOption, TabItem } from '../../shared/components'
import type { CarrierQuote, CustomerQuote, Load, LoadStatus } from '../../shared/types'
import {
  calculateLoadMargin,
  calculateMarginPercent,
  formatContactNumber,
  formatCurrency,
  formatScheduleWindow,
} from '../../shared/utils'
import {
  acceptLoadCustomerQuote,
  cloneLoad,
  deleteLoad,
  deleteLoadDocument,
  getBolPdfUrl,
  getLoad,
  getLoadDocumentUrl,
  getRateConfirmPdfUrl,
  listLoadCarrierQuotes,
  listLoadCustomerQuotes,
  listLoadDocuments,
  listLoadEvents,
  tenderLoadCarrierQuote,
  updateLoadStatus,
  uploadLoadDocument,
} from './loadsApi'
import type { LoadDocumentSummary, LoadStatusEvent } from './loadsApi'

const PATH_STEPS: LoadStatus[] = [
  'Draft',
  'Available',
  'Carrier assigned',
  'Dispatched',
  'Picked up',
  'In transit',
  'Delivered',
]

type WorkspaceTab = 'overview' | 'quotes' | 'documents' | 'history'
type DocSubTab = 'rate-confirm' | 'bol' | 'attachments'

const WORKSPACE_TABS: TabItem<WorkspaceTab>[] = [
  { id: 'overview', label: 'Overview / Track' },
  { id: 'quotes', label: 'Quotes' },
  { id: 'documents', label: 'Documents' },
  { id: 'history', label: 'History' },
]

const DOC_TABS: TabItem<DocSubTab>[] = [
  { id: 'rate-confirm', label: 'View Rate Confirm' },
  { id: 'bol', label: 'View BOL' },
  { id: 'attachments', label: 'Attachments' },
]

const DOC_TYPE_OPTIONS: SelectOption[] = [
  { value: 'POD', label: 'Proof of Delivery (POD)' },
  { value: 'BOL', label: 'Bill of Lading (BOL)' },
  { value: 'RATE_CONFIRM', label: 'Rate Confirmation' },
  { value: 'INVOICE', label: 'Carrier Invoice' },
  { value: 'OTHER', label: 'Other' },
]

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function LoadDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [load, setLoad] = useState<Load | null>(null)
  const [events, setEvents] = useState<LoadStatusEvent[]>([])
  const [documents, setDocuments] = useState<LoadDocumentSummary[]>([])
  const [customerQuotes, setCustomerQuotes] = useState<CustomerQuote[]>([])
  const [carrierQuotes, setCarrierQuotes] = useState<CarrierQuote[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview')
  const [docTab, setDocTab] = useState<DocSubTab>('rate-confirm')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const [checkpointLocation, setCheckpointLocation] = useState('')
  const [checkpointNote, setCheckpointNote] = useState('')
  const [checkpointPod, setCheckpointPod] = useState(false)

  const [uploadType, setUploadType] = useState<LoadDocumentSummary['documentType']>('POD')
  const [uploading, setUploading] = useState(false)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    Promise.all([
      getLoad(id),
      listLoadEvents(id),
      listLoadDocuments(id),
      listLoadCustomerQuotes(id).catch(() => []),
      listLoadCarrierQuotes(id).catch(() => []),
    ])
      .then(([loadData, eventData, docData, cqData, caqData]) => {
        if (cancelled) return
        setLoad(loadData)
        setCheckpointPod(Boolean(loadData.pod))
        setEvents(eventData)
        setDocuments(docData)
        setCustomerQuotes(cqData)
        setCarrierQuotes(caqData)
        setError(null)
      })
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Unable to load details.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id])

  async function refreshEvents(loadId: string) {
    try {
      setEvents(await listLoadEvents(loadId))
    } catch {
      // ignore secondary refresh error
    }
  }

  async function handleStatusChange(nextStatus: LoadStatus) {
    if (!load) return
    setActionError(null)
    setBusy(true)
    try {
      const updated = await updateLoadStatus(load.id, {
        status: nextStatus,
        pod: nextStatus === 'Delivered' ? checkpointPod : false,
        location: checkpointLocation.trim() || null,
        note: checkpointNote.trim() || null,
      })
      setLoad(updated)
      setCheckpointLocation('')
      setCheckpointNote('')
      await refreshEvents(load.id)
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : 'Failed to update status.',
      )
    } finally {
      setBusy(false)
    }
  }

  async function handleClone() {
    if (!load) return
    setActionError(null)
    setBusy(true)
    try {
      const cloned = await cloneLoad(load.id)
      navigate(`/loads/${cloned.id}/edit`)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to clone load.')
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete() {
    if (!load) return
    setBusy(true)
    try {
      await deleteLoad(load.id)
      navigate('/loads')
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete load.')
      setConfirmDelete(false)
    } finally {
      setBusy(false)
    }
  }

  async function handleCheckpointSubmit(e: FormEvent) {
    e.preventDefault()
    if (!load) return
    await handleStatusChange(load.status)
  }

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file || !load) return
    setUploading(true)
    setActionError(null)
    try {
      const created = await uploadLoadDocument(load.id, uploadType, file)
      setDocuments((prev) => [created, ...prev])
      e.target.value = ''
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to upload document.')
    } finally {
      setUploading(false)
    }
  }

  async function handleAcceptCustomerQuote(quoteId: string) {
    if (!load) return
    setBusy(true)
    setActionError(null)
    try {
      await acceptLoadCustomerQuote(quoteId)
      const [refreshedLoad, refreshedQuotes] = await Promise.all([
        getLoad(load.id),
        listLoadCustomerQuotes(load.id),
      ])
      setLoad(refreshedLoad)
      setCustomerQuotes(refreshedQuotes)
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Failed to accept quote.')
    } finally {
      setBusy(false)
    }
  }

  async function handleTenderCarrierQuote(quoteId: string) {
    if (!load) return
    setBusy(true)
    setActionError(null)
    try {
      await tenderLoadCarrierQuote(quoteId)
      const [refreshedLoad, refreshedQuotes, refreshedEvents] = await Promise.all([
        getLoad(load.id),
        listLoadCarrierQuotes(load.id),
        listLoadEvents(load.id),
      ])
      setLoad(refreshedLoad)
      setCarrierQuotes(refreshedQuotes)
      setEvents(refreshedEvents)
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Failed to tender carrier quote.')
    } finally {
      setBusy(false)
    }
  }

  async function handleDeleteDoc(docId: string) {
    if (!load) return
    try {
      await deleteLoadDocument(load.id, docId)
      setDocuments((prev) => prev.filter((d) => d.id !== docId))
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete document.')
    }
  }

  if (loading) {
    return (
      <div className="ff-panel" style={{ padding: 24 }}>
        <Spinner />
      </div>
    )
  }

  if (error || !load) {
    return (
      <div>
        <Notice>{error || 'Load not found.'}</Notice>
        <Link to="/loads" className="ff-link">
          ← Back to Loads
        </Link>
      </div>
    )
  }

  const loadCode = load.loadNumber || load.id
  const stepIdx = PATH_STEPS.indexOf(load.status)
  const nextStep =
    stepIdx >= 0 && stepIdx < PATH_STEPS.length - 1 ? PATH_STEPS[stepIdx + 1] : null
  const margin = calculateLoadMargin(load)
  const marginPct = calculateMarginPercent(load)

  const mapsQuery =
    load.origin && load.destination
      ? `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(load.origin)}&destination=${encodeURIComponent(load.destination)}`
      : null

  return (
    <div>
      <div style={{ marginBottom: 10 }}>
        <Link to="/loads" className="ff-link" style={{ fontSize: 13 }}>
          ← All Loads
        </Link>
      </div>

      <RecordHeader
        icon="LD"
        recordType="Load"
        title={loadCode}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => navigate(`/loads/${load.id}/edit`)}
            >
              Edit
            </Button>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => void handleClone()}
            >
              Clone
            </Button>
            <Button
              variant="secondary"
              onClick={() =>
                window.open(getRateConfirmPdfUrl(load.id), '_blank', 'noopener,noreferrer')
              }
            >
              Rate Confirm PDF
            </Button>
            <Button
              variant="secondary"
              onClick={() =>
                window.open(getBolPdfUrl(load.id), '_blank', 'noopener,noreferrer')
              }
            >
              BOL PDF
            </Button>
            <button
              type="button"
              className="ff-btn-danger"
              disabled={busy}
              onClick={() => setConfirmDelete(true)}
            >
              Delete
            </button>
          </>
        }
        highlights={[
          { label: 'Mode / Equipment', value: load.equipment || '—' },
          { label: 'Origin', value: load.origin || '—' },
          { label: 'Destination', value: load.destination || '—' },
          {
            label: 'Pickup',
            value: `${load.pickup || '—'} · ${formatScheduleWindow(load.pickupTimeType, load.pickupTime, load.pickupTimeTo)}`,
          },
          {
            label: 'Deliver',
            value: `${load.delivery || '—'} · ${formatScheduleWindow(load.deliveryTimeType, load.deliveryTime, load.deliveryTimeTo)}`,
          },
          { label: 'Status', value: <StatusTag status={load.status} /> },
        ]}
      />

      <ChevronPath
        steps={PATH_STEPS}
        currentStep={load.status}
        onSelectStep={(s) => void handleStatusChange(s)}
        onAdvance={nextStep ? () => void handleStatusChange(nextStep) : undefined}
        advanceLabel={nextStep ? `Mark ${nextStep}` : undefined}
        busy={busy}
      />

      {actionError ? <Notice>{actionError}</Notice> : null}

      <div className="ff-record-grid">
        {/* Left Details Column */}
        <aside className="ff-panel">
          <CollapsibleSection title="Information">
            <div className="ff-detail-field">
              <span className="ff-detail-label">Customer</span>
              <strong>{load.customer}</strong>
            </div>
            <div className="ff-detail-field">
              <span className="ff-detail-label">Reference / PO #</span>
              <span>{load.reference || '—'}</span>
            </div>
            <div className="ff-detail-field">
              <span className="ff-detail-label">Pickup Conf #</span>
              <span>{load.pickupConfNumber || '—'}</span>
            </div>
            <div className="ff-detail-field">
              <span className="ff-detail-label">Delivery Conf #</span>
              <span>{load.deliveryConfNumber || '—'}</span>
            </div>
            <div className="ff-detail-field">
              <span className="ff-detail-label">Commodity</span>
              <span>{load.commodity || '—'}</span>
            </div>
            <div className="ff-detail-field">
              <span className="ff-detail-label">Weight</span>
              <span>{load.weight ? `${load.weight} lbs` : '—'}</span>
            </div>
            <div className="ff-detail-field">
              <span className="ff-detail-label">Skids</span>
              <span>{load.skids != null ? load.skids : '—'}</span>
            </div>
            <div className="ff-detail-field">
              <span className="ff-detail-label">POD Received</span>
              <span>{load.pod ? 'Yes' : 'Pending'}</span>
            </div>
          </CollapsibleSection>

          <CollapsibleSection title="Carrier Information">
            <div className="ff-detail-field full">
              <span className="ff-detail-label">Carrier</span>
              <strong>{load.carrier || 'Unassigned'}</strong>
            </div>
            <div className="ff-detail-field full">
              <span className="ff-detail-label">Carrier Email</span>
              <span>{load.carrierEmail || '—'}</span>
            </div>
            <div className="ff-detail-field full">
              <span className="ff-detail-label">Driver</span>
              <span>
                {load.driverName || 'Unassigned'}
                {load.driverPhone ? ` (${formatContactNumber(load.driverPhone)})` : ''}
              </span>
            </div>
            <div className="ff-detail-field full">
              <span className="ff-detail-label">Carrier Note</span>
              <span>{load.specialInstructions || '—'}</span>
            </div>
          </CollapsibleSection>

          <CollapsibleSection title="Rates & Margin (CAD)">
            <div className="ff-detail-field">
              <span className="ff-detail-label">Customer Rate</span>
              <strong>{formatCurrency(load.revenue)}</strong>
            </div>
            <div className="ff-detail-field">
              <span className="ff-detail-label">Carrier Rate</span>
              <span>{formatCurrency(load.cost)}</span>
            </div>
            <div className="ff-detail-field">
              <span className="ff-detail-label">Direct Costs</span>
              <span>{formatCurrency(load.extra)}</span>
            </div>
            <div className="ff-detail-field">
              <span className="ff-detail-label">Est. Margin</span>
              <strong className={margin < 0 ? 'ff-bad' : 'ff-good'}>
                {formatCurrency(margin)} ({marginPct.toFixed(1)}%)
              </strong>
            </div>
          </CollapsibleSection>

          <CollapsibleSection title="Instructions & Notes">
            <div className="ff-detail-field full">
              <span className="ff-detail-label">Load Posting Description</span>
              <span>{load.postingDescription || '—'}</span>
            </div>
          </CollapsibleSection>
        </aside>

        {/* Right Tabbed Workspace */}
        <section className="ff-panel">
          <TabBar tabs={WORKSPACE_TABS} activeTab={activeTab} onChange={setActiveTab} />

          {activeTab === 'overview' ? (
            <div className="ff-tab-body">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 14,
                }}
              >
                <div>
                  <h3 style={{ margin: 0 }}>Route & Tracking</h3>
                  <div className="ff-muted">
                    {load.origin || '—'} → {load.destination || '—'}
                  </div>
                </div>
                {mapsQuery ? (
                  <a
                    href={mapsQuery}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ff-btn-secondary"
                    style={{ textDecoration: 'none', fontSize: 12 }}
                  >
                    Open Route in Google Maps ↗
                  </a>
                ) : null}
              </div>

              <form onSubmit={(e) => void handleCheckpointSubmit(e)}>
                <FormGrid>
                  <TextInput
                    label="Checkpoint location"
                    placeholder="e.g. Kingston, ON"
                    value={checkpointLocation}
                    onChange={(e) => setCheckpointLocation(e.target.value)}
                  />
                  <TextInput
                    label="Tracking note"
                    placeholder="Arrival / departure / delay update"
                    value={checkpointNote}
                    onChange={(e) => setCheckpointNote(e.target.value)}
                  />
                  <CheckboxField
                    label="POD received"
                    checked={checkpointPod}
                    onChange={(e) => setCheckpointPod(e.target.checked)}
                  />
                </FormGrid>
                <FormActions
                  submitLabel={busy ? 'Saving…' : 'Record tracking update'}
                  submitting={busy}
                />
              </form>
            </div>
          ) : null}

          {activeTab === 'quotes' ? (
            <div className="ff-tab-body">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 10,
                }}
              >
                <h3 style={{ margin: 0 }}>Customer Quotes ({customerQuotes.length})</h3>
                <Link to="/customer-quotes" className="ff-link" style={{ fontSize: 12 }}>
                  Manage all customer quotes ↗
                </Link>
              </div>
              {customerQuotes.length === 0 ? (
                <div className="ff-muted" style={{ marginBottom: 20 }}>
                  No customer quotes for this load yet.
                </div>
              ) : (
                <div className="ff-timeline" style={{ marginBottom: 22 }}>
                  {customerQuotes.map((q) => (
                    <div key={q.id} className="ff-timeline-item">
                      <div>
                        <strong>{q.quoteNumber}</strong> · <StatusTag status={q.status} /> ·{' '}
                        <span>{q.pricingType}</span>
                        <div className="ff-muted" style={{ marginTop: 4 }}>
                          {formatCurrency(q.totalAmount, q.currency || 'CAD')} · Date: {q.quoteDate}
                        </div>
                      </div>
                      {q.status === 'Pending' ? (
                        <button
                          type="button"
                          className="ff-btn-primary"
                          style={{ padding: '5px 10px', fontSize: 12 }}
                          disabled={busy}
                          onClick={() => void handleAcceptCustomerQuote(q.id)}
                        >
                          Accept
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 10,
                }}
              >
                <h3 style={{ margin: 0 }}>
                  Carrier Quotes ({carrierQuotes.length}) · Sorted by Carrier Total ↑
                </h3>
                <Link to="/carrier-quotes" className="ff-link" style={{ fontSize: 12 }}>
                  Manage all carrier quotes ↗
                </Link>
              </div>
              {carrierQuotes.length === 0 ? (
                <div className="ff-muted">
                  No carrier bids recorded for this load yet.
                </div>
              ) : (
                <div className="ff-timeline">
                  {carrierQuotes.map((q) => (
                    <div key={q.id} className="ff-timeline-item">
                      <div>
                        <strong>{q.quoteNumber}</strong> ·{' '}
                        <span>
                          {q.carrier}
                          {q.carrierEquipment ? ` (${q.carrierEquipment})` : ''}
                        </span>{' '}
                        {q.accepted ? <StatusTag status="Accepted" /> : null}
                        <div className="ff-muted" style={{ marginTop: 4 }}>
                          <strong>{formatCurrency(q.carrierTotal, q.currency || 'CAD')}</strong> ·{' '}
                          {q.networkType} network
                          {q.estimatedTransitDays ? ` · ${q.estimatedTransitDays}d transit` : ''}
                        </div>
                      </div>
                      {!q.accepted ? (
                        <button
                          type="button"
                          className="ff-btn-primary"
                          style={{ padding: '5px 10px', fontSize: 12 }}
                          disabled={busy}
                          onClick={() => void handleTenderCarrierQuote(q.id)}
                        >
                          Tender
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}

          {activeTab === 'documents' ? (
            <div>
              <TabBar tabs={DOC_TABS} activeTab={docTab} onChange={setDocTab} />
              <div className="ff-tab-body">
                {docTab === 'rate-confirm' ? (
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        marginBottom: 10,
                      }}
                    >
                      <span className="ff-muted">
                        Carrier Rate Confirmation & Dispatch Sheet
                      </span>
                      <a
                        href={getRateConfirmPdfUrl(load.id)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ff-link"
                      >
                        Open PDF in new tab ↗
                      </a>
                    </div>
                    <iframe
                      title="Rate Confirmation PDF"
                      src={getRateConfirmPdfUrl(load.id)}
                      className="ff-pdf-frame"
                    />
                  </div>
                ) : null}

                {docTab === 'bol' ? (
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        marginBottom: 10,
                      }}
                    >
                      <span className="ff-muted">Bill of Lading (Straight)</span>
                      <a
                        href={getBolPdfUrl(load.id)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ff-link"
                      >
                        Open BOL PDF in new tab ↗
                      </a>
                    </div>
                    <iframe
                      title="Bill of Lading PDF"
                      src={getBolPdfUrl(load.id)}
                      className="ff-pdf-frame"
                    />
                  </div>
                ) : null}

                {docTab === 'attachments' ? (
                  <div>
                    <FormGrid>
                      <SelectInput
                        label="Document type"
                        options={DOC_TYPE_OPTIONS}
                        value={uploadType}
                        onChange={(e) =>
                          setUploadType(
                            e.target.value as LoadDocumentSummary['documentType'],
                          )
                        }
                      />
                      <label className="ff-field">
                        <span>Upload paperwork (PDF / image, max 10 MB)</span>
                        <input
                          type="file"
                          className="ff-input"
                          disabled={uploading}
                          onChange={(e) => void handleFileUpload(e)}
                        />
                      </label>
                    </FormGrid>

                    <div className="ff-timeline" style={{ marginTop: 18 }}>
                      {documents.length === 0 ? (
                        <div className="ff-muted">
                          No attachments uploaded yet. Upload a signed POD, BOL, or carrier invoice above.
                        </div>
                      ) : (
                        documents.map((doc) => (
                          <div key={doc.id} className="ff-timeline-item">
                            <div>
                              <StatusTag status={doc.documentType} />{' '}
                              <a
                                href={getLoadDocumentUrl(load.id, doc.id)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="ff-link"
                                style={{ marginLeft: 6 }}
                              >
                                {doc.fileName}
                              </a>
                              <div className="ff-muted" style={{ marginTop: 4 }}>
                                {formatBytes(doc.fileSize)} · Uploaded{' '}
                                {new Date(doc.uploadedAt).toLocaleString()}
                              </div>
                            </div>
                            <button
                              type="button"
                              className="ff-btn-danger"
                              style={{ padding: '4px 10px', fontSize: 12 }}
                              onClick={() => void handleDeleteDoc(doc.id)}
                            >
                              Delete
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {activeTab === 'history' ? (
            <div className="ff-tab-body">
              {events.length === 0 ? (
                <div className="ff-muted">No status events recorded yet.</div>
              ) : (
                <div className="ff-timeline" style={{ maxHeight: 480 }}>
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
            </div>
          ) : null}
        </section>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete load"
        message={`Are you sure you want to delete "${loadCode}"? This action cannot be undone.`}
        confirmLabel="Confirm delete"
        confirming={busy}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  )
}
