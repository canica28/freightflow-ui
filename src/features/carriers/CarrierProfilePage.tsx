import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ApiError } from '../../shared/api'
import {
  Button,
  CheckboxField,
  DataTable,
  FormActions,
  FormGrid,
  FormSection,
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
import {
  assignCarrierToMatchedLoad,
  getCarrier,
  matchTruckToLoads,
  updateCarrierCompliance,
} from './carriersApi'

type ProfileTab = 'details' | 'match'

const PROFILE_TABS: TabItem<ProfileTab>[] = [
  { id: 'details', label: 'Details & Compliance' },
  { id: 'match', label: 'Truck / Load Match' },
]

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
  const [carrier, setCarrier] = useState<Carrier | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<ProfileTab>('details')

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
    getCarrier(id)
      .then((data) => {
        if (cancelled) return
        setCarrier(data)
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
        setMatchForm((f) => ({ ...f, equipment: data.equipment ?? '' }))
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
      await assignCarrierToMatchedLoad(load.id, carrier.id)
      setMatches((prev) => prev.filter((m) => m.id !== load.id))
      setNotice(`Assigned ${carrier.name} to load ${load.loadNumber || load.id}.`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to assign load.')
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
          <Button
            variant="secondary"
            onClick={() => setActiveTab(activeTab === 'details' ? 'match' : 'details')}
          >
            {activeTab === 'details' ? 'Truck-Load Match' : 'Compliance Details'}
          </Button>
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

      <section className="ff-panel">
        <TabBar tabs={PROFILE_TABS} activeTab={activeTab} onChange={setActiveTab} />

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

              <FormActions
                submitLabel={saving ? 'Saving…' : 'Save Compliance Profile'}
                submitting={saving}
              />
            </form>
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
  )
}
