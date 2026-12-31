import { useEffect, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ApiError } from '../../shared/api'
import {
  Button,
  CheckboxField,
  CollapsibleSection,
  DataTable,
  FormActions,
  FormGrid,
  FormSection,
  MetricCard,
  Notice,
  RecordHeader,
  SelectInput,
  Spinner,
  StatusTag,
  TabBar,
  TextInput,
} from '../../shared/components'
import type { DataTableColumn, SelectOption, TabItem } from '../../shared/components'
import { EQUIPMENT_TYPES } from '../../shared/types'
import type { Carrier, Load } from '../../shared/types'
import { formatContactNumber, formatCurrency } from '../../shared/utils'
import { CarrierInsuranceCard } from './CarrierInsuranceCard'
import { toInsuranceForm, toInsurancePayload } from './carrierInsuranceUtils'
import type { CarrierInsuranceForm } from './carrierInsuranceUtils'
import {
  assignCarrierToMatchedLoad,
  deleteCarrierAttachment,
  getCarrier,
  getCarrierAttachmentUrl,
  listCarrierAttachments,
  listCarrierLoads,
  matchTruckToLoads,
  updateCarrierCompliance,
  uploadCarrierAttachment,
} from './carriersApi'
import type { CarrierAttachment } from './carriersApi'

type ProfileTab = 'details' | 'attachments' | 'loads' | 'match'

const ATTACHMENT_TYPE_OPTIONS: SelectOption[] = [
  { value: 'Contract', label: 'Contract' },
  { value: 'Carrier Packet', label: 'Carrier Packet' },
  { value: 'Certificate of Insurance', label: 'Certificate of Insurance' },
  { value: 'W-9 / Tax', label: 'W-9 / Tax' },
  { value: 'Authority', label: 'Authority' },
  { value: 'Other', label: 'Other' },
]

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

const RISK_OPTIONS: SelectOption[] = [
  { value: 'Acceptable', label: 'Acceptable' },
  { value: 'Warning', label: 'Warning' },
  { value: 'Unacceptable', label: 'Unacceptable' },
]

const REVIEW_OPTIONS: SelectOption[] = [
  { value: 'Approved', label: 'Approved' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Rejected', label: 'Rejected' },
]

const SAFETY_OPTIONS: SelectOption[] = [
  { value: 'Satisfactory', label: 'Satisfactory' },
  { value: 'Conditional', label: 'Conditional' },
  { value: 'Unsatisfactory', label: 'Unsatisfactory' },
  { value: 'Not Rated', label: 'Not Rated' },
]

const EQUIPMENT_OPTIONS: SelectOption[] = [
  { value: '', label: 'Any equipment' },
  ...EQUIPMENT_TYPES.map((e) => ({ value: e, label: e })),
]

function riskVisual(value?: string) {
  if (value === 'Unacceptable') return { cls: 'ff-risk-circle ff-risk-bad', symbol: '✕' }
  if (value === 'Warning') return { cls: 'ff-risk-circle ff-risk-warn', symbol: '!' }
  return { cls: 'ff-risk-circle ff-risk-ok', symbol: '✓' }
}

export function CarrierProfilePage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [carrier, setCarrier] = useState<Carrier | null>(null)
  const [carrierLoads, setCarrierLoads] = useState<Load[]>([])
  const [attachments, setAttachments] = useState<CarrierAttachment[]>([])
  const [uploadType, setUploadType] = useState('Certificate of Insurance')
  const [uploading, setUploading] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<ProfileTab>('loads')

  const [compliance, setCompliance] = useState({
    dotNumber: '',
    mcNumber: '',
    reviewStatus: 'Pending',
    safetyRating: 'Satisfactory',
    overallRisk: 'Acceptable',
    authorityRisk: 'Acceptable',
    insuranceRisk: 'Acceptable',
    safetyRisk: 'Acceptable',
    operationRisk: 'Acceptable',
    companyRisk: 'Acceptable',
    monitorCarrier: true,
    reviewComments: '',
  })
  const [insuranceForm, setInsuranceForm] = useState<CarrierInsuranceForm>(() =>
    toInsuranceForm(null),
  )
  const [saving, setSaving] = useState(false)

  const [matchForm, setMatchForm] = useState({
    equipment: '',
    origin: '',
    destination: '',
    fromDate: '',
    toDate: '',
  })
  const [matches, setMatches] = useState<Load[]>([])
  const [matching, setMatching] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    Promise.all([
      getCarrier(id),
      listCarrierLoads(id).catch(() => []),
      listCarrierAttachments(id).catch(() => []),
    ])
      .then(([data, loadsData, attData]) => {
        if (cancelled) return
        setCarrier(data)
        setCarrierLoads(loadsData)
        setAttachments(attData)
        setCompliance({
          dotNumber: data.dotNumber ?? '',
          mcNumber: data.mcNumber ?? '',
          reviewStatus: data.reviewStatus ?? 'Pending',
          safetyRating: data.safetyRating ?? 'Satisfactory',
          overallRisk: data.overallRisk ?? 'Acceptable',
          authorityRisk: data.authorityRisk ?? 'Acceptable',
          insuranceRisk: data.insuranceRisk ?? 'Acceptable',
          safetyRisk: data.safetyRisk ?? 'Acceptable',
          operationRisk: data.operationRisk ?? 'Acceptable',
          companyRisk: data.companyRisk ?? 'Acceptable',
          monitorCarrier: data.monitorCarrier ?? true,
          reviewComments: data.reviewComments ?? '',
        })
        setInsuranceForm(toInsuranceForm(data.insurance))
        const firstEq =
          data.equipment && !data.equipment.includes(',') ? data.equipment : ''
        setMatchForm((f) => ({ ...f, equipment: firstEq }))
        setError(null)
      })
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Unable to load carrier profile.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id])

  async function handleSaveCompliance(e: FormEvent) {
    e.preventDefault()
    if (!carrier) return
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const updated = await updateCarrierCompliance(carrier.id, {
        ...compliance,
        dotNumber: compliance.dotNumber.trim() || null,
        mcNumber: compliance.mcNumber.trim() || null,
        reviewComments: compliance.reviewComments.trim() || null,
        insurance: toInsurancePayload(insuranceForm),
      })
      setCarrier(updated)
      setNotice('Carrier compliance profile saved.')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save compliance profile.')
    } finally {
      setSaving(false)
    }
  }

  async function handleRunMatch(e: FormEvent) {
    e.preventDefault()
    if (!carrier) return
    setMatching(true)
    setError(null)
    try {
      const results = await matchTruckToLoads(carrier.id, matchForm)
      setMatches(results)
      setHasSearched(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to run truck-load match.')
    } finally {
      setMatching(false)
    }
  }

  async function handleAssignMatchedLoad(load: Load) {
    if (!carrier) return
    setError(null)
    try {
      const assigned = await assignCarrierToMatchedLoad(load.id, carrier.id)
      setMatches((prev) => prev.filter((m) => m.id !== load.id))
      setCarrierLoads((prev) => [assigned, ...prev])
      setNotice(`Assigned ${carrier.name} to load ${load.loadNumber || load.id}.`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to assign load.')
    }
  }

  async function handleUploadAttachment(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file || !carrier) return
    setUploading(true)
    setError(null)
    try {
      const created = await uploadCarrierAttachment(carrier.id, uploadType, file)
      setAttachments((prev) => [created, ...prev])
      setNotice(`Uploaded "${created.fileName}".`)
      e.target.value = ''
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload attachment.')
    } finally {
      setUploading(false)
    }
  }

  async function handleDeleteAttachment(attachmentId: string) {
    if (!carrier) return
    try {
      await deleteCarrierAttachment(carrier.id, attachmentId)
      setAttachments((prev) => prev.filter((a) => a.id !== attachmentId))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete attachment.')
    }
  }

  if (loading) {
    return (
      <div className="ff-panel" style={{ padding: 24 }}>
        <Spinner />
      </div>
    )
  }

  if (error && !carrier) {
    return (
      <div>
        <Notice>{error}</Notice>
        <Link to="/carriers" className="ff-link">
          ← Back to Carriers
        </Link>
      </div>
    )
  }

  if (!carrier) return null

  const riskCards = [
    { label: 'Overall Risk', value: compliance.overallRisk },
    { label: 'Authority Risk', value: compliance.authorityRisk },
    { label: 'Insurance Risk', value: compliance.insuranceRisk },
    { label: 'Safety Risk', value: compliance.safetyRisk },
    { label: 'Operation Risk', value: compliance.operationRisk },
    { label: 'Company Risk', value: compliance.companyRisk },
  ]

  const profileTabs: TabItem<ProfileTab>[] = [
    { id: 'loads', label: `Loads (${carrierLoads.length})` },
    { id: 'details', label: 'Details & Compliance' },
    { id: 'attachments', label: `Attachments (${attachments.length})` },
    { id: 'match', label: 'Truck / Load Match' },
  ]

  const attachmentColumns: DataTableColumn<CarrierAttachment>[] = [
    {
      key: 'fileName',
      header: 'Attachment',
      render: (a) => (
        <a
          href={getCarrierAttachmentUrl(carrier.id, a.id)}
          target="_blank"
          rel="noopener noreferrer"
          className="ff-link"
          style={{ textDecoration: 'none' }}
        >
          {a.fileName}
        </a>
      ),
    },
    { key: 'size', header: 'Size', render: (a) => formatFileSize(a.fileSize) },
    {
      key: 'type',
      header: 'Attachment type',
      render: (a) => <StatusTag status={a.attachmentType} />,
    },
    {
      key: 'created',
      header: 'Created',
      render: (a) => new Date(a.uploadedAt).toLocaleString(),
    },
    { key: 'by', header: 'By', render: (a) => a.uploadedBy || 'Admin' },
    {
      key: 'delete',
      header: 'Actions',
      render: (a) => (
        <button
          type="button"
          className="ff-btn-danger"
          style={{ padding: '4px 9px', fontSize: 12 }}
          onClick={() => void handleDeleteAttachment(a.id)}
        >
          Delete
        </button>
      ),
    },
  ]

  const nonCancelledLoads = carrierLoads.filter((l) => l.status !== 'Cancelled')
  const deliveredCount = nonCancelledLoads.filter((l) => l.status === 'Delivered').length
  const activeCount = nonCancelledLoads.length - deliveredCount
  const totalCarrierPay = nonCancelledLoads.reduce(
    (sum, l) => sum + Number(l.cost || 0) + Number(l.extra || 0),
    0,
  )

  const loadsByDateMap = new Map<string, number>()
  for (const l of nonCancelledLoads) {
    const label = l.pickup || 'Unscheduled'
    const pay = Number(l.cost || 0) + Number(l.extra || 0)
    loadsByDateMap.set(label, (loadsByDateMap.get(label) ?? 0) + pay)
  }
  const bookedChartPoints = Array.from(loadsByDateMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-12)
  const maxBookedPay = Math.max(1, ...bookedChartPoints.map(([, val]) => val))

  const carrierLoadColumns: DataTableColumn<Load>[] = [
    {
      key: 'id',
      header: 'Load Number',
      render: (l) => (
        <Link to={`/loads/${l.id}`} className="ff-link" style={{ textDecoration: 'none' }}>
          {l.loadNumber || l.id}
        </Link>
      ),
    },
    { key: 'status', header: 'Load Status', render: (l) => <StatusTag status={l.status} /> },
    { key: 'customer', header: 'Customer', render: (l) => l.customer },
    { key: 'equipment', header: 'Mode', render: (l) => l.equipment || '—' },
    { key: 'pickup', header: 'Expected Ship Date', render: (l) => l.pickup || '—' },
    { key: 'origin', header: 'Origin', render: (l) => l.origin || '—' },
    { key: 'destination', header: 'Destination', render: (l) => l.destination || '—' },
    {
      key: 'pay',
      header: 'Carrier Pay',
      render: (l) => formatCurrency(Number(l.cost || 0) + Number(l.extra || 0)),
    },
    {
      key: 'pod',
      header: 'POD',
      render: (l) =>
        l.pod ? (
          <span className="ff-good">Received</span>
        ) : (
          <span className="ff-muted">Pending</span>
        ),
    },
  ]

  const matchColumns: DataTableColumn<Load>[] = [
    {
      key: 'id',
      header: 'Load Number',
      render: (l) => (
        <Link to={`/loads/${l.id}`} className="ff-link" style={{ textDecoration: 'none' }}>
          {l.loadNumber || l.id}
        </Link>
      ),
    },
    { key: 'customer', header: 'Customer', render: (l) => l.customer },
    { key: 'equipment', header: 'Equipment', render: (l) => l.equipment || '—' },
    { key: 'origin', header: 'Origin', render: (l) => l.origin || '—' },
    { key: 'destination', header: 'Destination', render: (l) => l.destination || '—' },
    { key: 'pickup', header: 'Expected Ship Date', render: (l) => l.pickup || '—' },
    { key: 'delivery', header: 'Expected Delivery', render: (l) => l.delivery || '—' },
    { key: 'revenue', header: 'Customer Rate', render: (l) => formatCurrency(l.revenue) },
    {
      key: 'action',
      header: 'Assign',
      render: (l) => (
        <Button
          disabled={carrier.active === false}
          style={{ padding: '5px 10px', fontSize: 12 }}
          onClick={() => void handleAssignMatchedLoad(l)}
        >
          Assign to Carrier
        </Button>
      ),
    },
  ]

  return (
    <div>
      <div style={{ marginBottom: 10 }}>
        <Link to="/carriers" className="ff-link" style={{ fontSize: 13 }}>
          ← All Carriers
        </Link>
      </div>

      <RecordHeader
        icon="CA"
        recordType="Transportation Profile"
        title={carrier.name}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => navigate(`/carriers/${carrier.id}/edit`)}
            >
              Edit Carrier
            </Button>
            <Button
              variant="secondary"
              onClick={() => setActiveTab(activeTab === 'details' ? 'match' : 'details')}
            >
              {activeTab === 'details' ? 'Truck-Load Match' : 'Compliance Details'}
            </Button>
          </>
        }
        highlights={[
          { label: 'Phone', value: formatContactNumber(carrier.phone) || '—' },
          { label: 'Email', value: carrier.email || '—' },
          { label: 'Equipment', value: carrier.equipment || '—' },
          { label: 'US DOT #', value: carrier.dotNumber || '—' },
          { label: 'MC / MX #', value: carrier.mcNumber || '—' },
          {
            label: 'Status',
            value: <StatusTag status={carrier.active === false ? 'Inactive' : 'Active'} />,
          },
        ]}
      />

      {error ? <Notice>{error}</Notice> : null}
      {notice ? <Notice>{notice}</Notice> : null}

      <div className="ff-record-grid">
        {/* Left Snapshot Column */}
        <aside className="ff-panel">
          <CollapsibleSection title="Account Snapshot">
            <div className="ff-detail-field full">
              <span className="ff-detail-label">Account Name</span>
              <strong>{carrier.name}</strong>
            </div>
            <div className="ff-detail-field">
              <span className="ff-detail-label">TMS Type</span>
              <span>Carrier (Ground)</span>
            </div>
            <div className="ff-detail-field">
              <span className="ff-detail-label">Equipment</span>
              <span>{carrier.equipment || '—'}</span>
            </div>
            <div className="ff-detail-field">
              <span className="ff-detail-label">Phone</span>
              <span>{formatContactNumber(carrier.phone) || '—'}</span>
            </div>
            <div className="ff-detail-field">
              <span className="ff-detail-label">Dispatch Contact</span>
              <span>{carrier.contact || '—'}</span>
            </div>
            <div className="ff-detail-field full">
              <span className="ff-detail-label">Email</span>
              <span>{carrier.email || '—'}</span>
            </div>
          </CollapsibleSection>

          <CollapsibleSection title="Transportation Profile Snapshot">
            <div className="ff-detail-field">
              <span className="ff-detail-label">Carrier Review Status</span>
              <span>{carrier.reviewStatus || 'Pending'}</span>
            </div>
            <div className="ff-detail-field">
              <span className="ff-detail-label">US DOT Number</span>
              <span>{carrier.dotNumber || '—'}</span>
            </div>
            <div className="ff-detail-field">
              <span className="ff-detail-label">MC / MX / FF Number</span>
              <span>{carrier.mcNumber || '—'}</span>
            </div>
            <div className="ff-detail-field">
              <span className="ff-detail-label">Out of Service</span>
              <span>{carrier.active === false ? 'Yes' : 'No'}</span>
            </div>
            <div className="ff-detail-field">
              <span className="ff-detail-label">Safety Rating</span>
              <span>{carrier.safetyRating || 'Satisfactory'}</span>
            </div>
            <div className="ff-detail-field">
              <span className="ff-detail-label">Next Insurance Expiry</span>
              <span>{carrier.expiry || '—'}</span>
            </div>
          </CollapsibleSection>
        </aside>

        {/* Right Tabbed Workspace */}
        <section className="ff-panel">
          <TabBar tabs={profileTabs} activeTab={activeTab} onChange={setActiveTab} />

        {activeTab === 'details' ? (
          <div className="ff-tab-body">
            <div className="ff-risk-strip" aria-label="FMCSA & SAFER Compliance Risk">
              {riskCards.map((item) => {
                const vis = riskVisual(item.value)
                return (
                  <div key={item.label} className="ff-risk-item">
                    <span className="ff-risk-pill">{item.label}</span>
                    <span className={vis.cls} title={item.value}>
                      {vis.symbol}
                    </span>
                    <span className="ff-muted" style={{ fontSize: 11 }}>
                      {item.value}
                    </span>
                  </div>
                )
              })}
            </div>

            <form onSubmit={(e) => void handleSaveCompliance(e)}>
              <FormSection title="FMCSA Registration & SAFER Watch" />
              <FormGrid>
                <TextInput
                  label="US DOT Number"
                  placeholder="e.g. 208105"
                  value={compliance.dotNumber}
                  onChange={(e) =>
                    setCompliance((c) => ({ ...c, dotNumber: e.target.value }))
                  }
                />
                <TextInput
                  label="MC / MX / FF Number"
                  placeholder="e.g. MC170846"
                  value={compliance.mcNumber}
                  onChange={(e) =>
                    setCompliance((c) => ({ ...c, mcNumber: e.target.value }))
                  }
                />
                <SelectInput
                  label="Carrier Review Status"
                  options={REVIEW_OPTIONS}
                  value={compliance.reviewStatus}
                  onChange={(e) =>
                    setCompliance((c) => ({ ...c, reviewStatus: e.target.value }))
                  }
                />
                <SelectInput
                  label="Safety Rating"
                  options={SAFETY_OPTIONS}
                  value={compliance.safetyRating}
                  onChange={(e) =>
                    setCompliance((c) => ({ ...c, safetyRating: e.target.value }))
                  }
                />
                <SelectInput
                  label="Overall Risk"
                  options={RISK_OPTIONS}
                  value={compliance.overallRisk}
                  onChange={(e) =>
                    setCompliance((c) => ({ ...c, overallRisk: e.target.value }))
                  }
                />
                <SelectInput
                  label="Authority Risk"
                  options={RISK_OPTIONS}
                  value={compliance.authorityRisk}
                  onChange={(e) =>
                    setCompliance((c) => ({ ...c, authorityRisk: e.target.value }))
                  }
                />
                <SelectInput
                  label="Insurance Risk"
                  options={RISK_OPTIONS}
                  value={compliance.insuranceRisk}
                  onChange={(e) =>
                    setCompliance((c) => ({ ...c, insuranceRisk: e.target.value }))
                  }
                />
                <SelectInput
                  label="Safety Risk"
                  options={RISK_OPTIONS}
                  value={compliance.safetyRisk}
                  onChange={(e) =>
                    setCompliance((c) => ({ ...c, safetyRisk: e.target.value }))
                  }
                />
                <SelectInput
                  label="Operation Risk"
                  options={RISK_OPTIONS}
                  value={compliance.operationRisk}
                  onChange={(e) =>
                    setCompliance((c) => ({ ...c, operationRisk: e.target.value }))
                  }
                />
                <SelectInput
                  label="Company Risk"
                  options={RISK_OPTIONS}
                  value={compliance.companyRisk}
                  onChange={(e) =>
                    setCompliance((c) => ({ ...c, companyRisk: e.target.value }))
                  }
                />
                <TextInput
                  label="Carrier Review Comments"
                  placeholder="Optional compliance notes"
                  value={compliance.reviewComments}
                  onChange={(e) =>
                    setCompliance((c) => ({ ...c, reviewComments: e.target.value }))
                  }
                />
                <CheckboxField
                  label="Monitor Carrier (SAFER Watch)"
                  checked={compliance.monitorCarrier}
                  onChange={(e) =>
                    setCompliance((c) => ({ ...c, monitorCarrier: e.target.checked }))
                  }
                />
              </FormGrid>

              <CarrierInsuranceCard
                value={insuranceForm}
                onChange={setInsuranceForm}
              />

              <FormActions
                submitLabel={saving ? 'Saving…' : 'Save Compliance Profile'}
                submitting={saving}
              />
            </form>
          </div>
        ) : null}

        {activeTab === 'attachments' ? (
          <div className="ff-tab-body">
            <FormGrid>
              <SelectInput
                label="Attachment type"
                options={ATTACHMENT_TYPE_OPTIONS}
                value={uploadType}
                onChange={(e) => setUploadType(e.target.value)}
              />
              <label className="ff-field">
                <span>+ Add Attachment (PDF / image, max 10 MB)</span>
                <input
                  type="file"
                  className="ff-input"
                  disabled={uploading}
                  onChange={(e) => void handleUploadAttachment(e)}
                />
              </label>
            </FormGrid>

            <div style={{ marginTop: 18 }}>
              <DataTable
                columns={attachmentColumns}
                data={attachments}
                getRowKey={(a) => a.id}
                emptyMessage="No attachments uploaded for this carrier yet."
              />
            </div>
          </div>
        ) : null}

        {activeTab === 'loads' ? (
          <div className="ff-tab-body">
            <h3 style={{ margin: '0 0 12px' }}>Account Snapshot — Carrier Loads Booked</h3>
            {bookedChartPoints.length === 0 ? (
              <div className="ff-muted" style={{ marginBottom: 18 }}>
                No booked carrier loads to chart yet.
              </div>
            ) : (
              <svg
                viewBox="0 0 560 185"
                role="img"
                aria-label="Carrier Loads Booked chart"
                style={{ width: '100%', maxHeight: 200, marginBottom: 18 }}
              >
                {bookedChartPoints.map(([dateLabel, pay], idx) => {
                  const barWidth = Math.min(54, Math.floor(460 / bookedChartPoints.length) - 10)
                  const step = Math.floor(500 / bookedChartPoints.length)
                  const x = 30 + idx * step
                  const height = Math.max(8, (pay / maxBookedPay) * 115)
                  const y = 142 - height
                  return (
                    <g key={dateLabel}>
                      <rect
                        x={x}
                        y={y}
                        width={Math.max(18, barWidth)}
                        height={height}
                        rx={3}
                        fill="var(--ff-primary)"
                      />
                      <text
                        x={x + Math.max(18, barWidth) / 2}
                        y={y - 6}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="600"
                        fill="currentColor"
                      >
                        {formatCurrency(pay)}
                      </text>
                      <text
                        x={x + Math.max(18, barWidth) / 2}
                        y={162}
                        textAnchor="middle"
                        fontSize="9"
                        fill="#6c7d92"
                      >
                        {dateLabel}
                      </text>
                    </g>
                  )
                })}
              </svg>
            )}

            <div className="ff-metrics" style={{ marginBottom: 18 }}>
              <MetricCard label="Total loads" value={nonCancelledLoads.length} />
              <MetricCard label="Active / In transit" value={activeCount} />
              <MetricCard label="Delivered" value={deliveredCount} />
              <MetricCard
                label="Total carrier pay"
                value={formatCurrency(totalCarrierPay)}
              />
            </div>

            <h3 style={{ margin: '0 0 10px' }}>
              Carrier Loads ({carrierLoads.length})
            </h3>
            <DataTable
              columns={carrierLoadColumns}
              data={carrierLoads}
              getRowKey={(l) => l.id}
              emptyMessage="No loads have been assigned to this carrier yet."
            />
          </div>
        ) : null}

        {activeTab === 'match' ? (
          <div className="ff-tab-body">
            <form onSubmit={(e) => void handleRunMatch(e)}>
              <FormSection title="Available Truck Posting Criteria" />
              <FormGrid>
                <SelectInput
                  label="Equipment"
                  options={EQUIPMENT_OPTIONS}
                  value={matchForm.equipment}
                  onChange={(e) =>
                    setMatchForm((f) => ({ ...f, equipment: e.target.value }))
                  }
                />
                <TextInput
                  label="Origin (city / province)"
                  placeholder="e.g. Toronto"
                  value={matchForm.origin}
                  onChange={(e) =>
                    setMatchForm((f) => ({ ...f, origin: e.target.value }))
                  }
                />
                <TextInput
                  label="Destination (city / province)"
                  placeholder="e.g. Montreal"
                  value={matchForm.destination}
                  onChange={(e) =>
                    setMatchForm((f) => ({ ...f, destination: e.target.value }))
                  }
                />
                <TextInput
                  label="Available from date"
                  type="date"
                  value={matchForm.fromDate}
                  onChange={(e) =>
                    setMatchForm((f) => ({ ...f, fromDate: e.target.value }))
                  }
                />
                <TextInput
                  label="Available to date"
                  type="date"
                  value={matchForm.toDate}
                  onChange={(e) =>
                    setMatchForm((f) => ({ ...f, toDate: e.target.value }))
                  }
                />
              </FormGrid>

              <FormActions
                submitLabel={matching ? 'Matching…' : 'Match Available Loads'}
                submitting={matching}
              />
            </form>

            {hasSearched ? (
              <div style={{ marginTop: 22 }}>
                <FormSection
                  title={`Matching Unassigned Loads (${matches.length})`}
                />
                <DataTable
                  columns={matchColumns}
                  data={matches}
                  getRowKey={(l) => l.id}
                  emptyMessage="No unassigned loads match these truck criteria."
                />
              </div>
            ) : null}
          </div>
        ) : null}
      </section>
      </div>
    </div>
  )
}
