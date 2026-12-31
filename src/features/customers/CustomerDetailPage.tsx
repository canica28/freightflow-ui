import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ApiError } from '../../shared/api'
import {
  Button,
  CheckboxField,
  CollapsibleSection,
  DataTable,
  FormActions,
  FormGrid,
  MetricCard,
  Notice,
  RecordHeader,
  SelectInput,
  Spinner,
  StatusTag,
  TabBar,
  TextAreaField,
  TextInput,
} from '../../shared/components'
import type { DataTableColumn, SelectOption, TabItem } from '../../shared/components'
import type { Load } from '../../shared/types'
import { formatContactNumber, formatCurrency } from '../../shared/utils'
import { getCustomerAnalytics, updateCustomerProfile } from './customersApi'
import type { CustomerAnalytics } from './customersApi'

type AccountTab = 'loads' | 'operations'

const ACCOUNT_TABS: TabItem<AccountTab>[] = [
  { id: 'loads', label: 'Loads & Revenue by Mode' },
  { id: 'operations', label: 'Operations & Performance' },
]

const CREDIT_STATUS_OPTIONS: SelectOption[] = [
  { value: 'Approved', label: 'Approved' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Hold', label: 'Hold' },
]

const BAR_COLORS = ['#00a1e0', '#014486', '#25b8a6', '#5a67d8']

export function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [analytics, setAnalytics] = useState<CustomerAnalytics | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<AccountTab>('loads')
  const [saving, setSaving] = useState(false)

  const [profile, setProfile] = useState({
    website: '',
    accountSite: 'HQ',
    creditReviewStatus: 'Approved',
    creditLimit: '50000',
    internalNotes: '',
    shippingHours: '08:00-17:00',
    receivingHours: '08:00-17:00',
    pickupAppointmentRequired: false,
    deliveryAppointmentRequired: false,
  })

  useEffect(() => {
    if (!id) return
    let cancelled = false
    getCustomerAnalytics(id)
      .then((data) => {
        if (cancelled) return
        setAnalytics(data)
        const c = data.customer
        setProfile({
          website: c.website ?? '',
          accountSite: c.accountSite ?? 'HQ',
          creditReviewStatus: c.creditReviewStatus ?? 'Approved',
          creditLimit: String(c.creditLimit ?? 50000),
          internalNotes: c.internalNotes ?? '',
          shippingHours: c.shippingHours ?? '08:00-17:00',
          receivingHours: c.receivingHours ?? '08:00-17:00',
          pickupAppointmentRequired: Boolean(c.pickupAppointmentRequired),
          deliveryAppointmentRequired: Boolean(c.deliveryAppointmentRequired),
        })
        setError(null)
      })
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Unable to load customer account.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id])

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault()
    if (!id) return
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      await updateCustomerProfile(id, {
        website: profile.website.trim() || null,
        accountSite: profile.accountSite.trim() || 'HQ',
        creditReviewStatus: profile.creditReviewStatus,
        creditLimit: Number(profile.creditLimit || 0),
        internalNotes: profile.internalNotes.trim() || null,
        shippingHours: profile.shippingHours.trim() || '08:00-17:00',
        receivingHours: profile.receivingHours.trim() || '08:00-17:00',
        pickupAppointmentRequired: profile.pickupAppointmentRequired,
        deliveryAppointmentRequired: profile.deliveryAppointmentRequired,
      })
      const refreshed = await getCustomerAnalytics(id)
      setAnalytics(refreshed)
      setNotice('Customer account profile and load defaults saved.')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save customer profile.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="ff-panel" style={{ padding: 24 }}>
        <Spinner />
      </div>
    )
  }

  if (error && !analytics) {
    return (
      <div>
        <Notice>{error}</Notice>
        <Link to="/customers" className="ff-link">
          ← Back to Accounts
        </Link>
      </div>
    )
  }

  if (!analytics) return null

  const { customer } = analytics
  const maxModeRev = Math.max(1, ...analytics.revenueByMode.map((p) => Number(p.revenue)))
  const perfBars = [
    { label: 'Delivered (POD)', count: analytics.podReceivedLoads, color: '#2e844a' },
    {
      label: 'Delivered (POD Pending)',
      count: Math.max(0, analytics.deliveredLoads - analytics.podReceivedLoads),
      color: '#00a1e0',
    },
    {
      label: 'Active / In Transit',
      count: Math.max(0, analytics.activeLoads - analytics.unassignedLoads),
      color: '#014486',
    },
    { label: 'Unassigned', count: analytics.unassignedLoads, color: '#dd7a01' },
  ]
  const maxPerf = Math.max(1, ...perfBars.map((b) => b.count))
  const deliveryRate =
    analytics.totalLoads > 0
      ? ((analytics.deliveredLoads / analytics.totalLoads) * 100).toFixed(1)
      : '0.0'

  const loadColumns: DataTableColumn<Load>[] = [
    {
      key: 'id',
      header: 'Load Number',
      render: (l) => (
        <Link to={`/loads/${l.id}`} className="ff-link" style={{ textDecoration: 'none' }}>
          {l.loadNumber || l.id}
        </Link>
      ),
    },
    { key: 'equipment', header: 'Mode', render: (l) => l.equipment || '—' },
    { key: 'origin', header: 'Origin', render: (l) => l.origin || '—' },
    { key: 'destination', header: 'Destination', render: (l) => l.destination || '—' },
    { key: 'pickup', header: 'Expected Ship Date', render: (l) => l.pickup || '—' },
    { key: 'status', header: 'Status', render: (l) => <StatusTag status={l.status} /> },
    { key: 'revenue', header: 'Customer Rate', render: (l) => formatCurrency(l.revenue) },
  ]

  return (
    <div>
      <div style={{ marginBottom: 10 }}>
        <Link to="/customers" className="ff-link" style={{ fontSize: 13 }}>
          ← All Accounts
        </Link>
      </div>

      <RecordHeader
        icon="AC"
        recordType="Account"
        title={customer.name}
        actions={
          <Button
            variant="secondary"
            onClick={() => navigate(`/customers/${customer.id}/edit`)}
          >
            Edit Account
          </Button>
        }
        highlights={[
          { label: 'Phone', value: formatContactNumber(customer.phone) || '—' },
          { label: 'Website', value: customer.website || '—' },
          { label: 'Account Site', value: customer.accountSite || 'HQ' },
          { label: 'Payment Terms', value: customer.terms || 'Net 30' },
          {
            label: 'Credit Review',
            value: <StatusTag status={customer.creditReviewStatus || 'Approved'} />,
          },
          {
            label: 'Credit Limit Available',
            value: <strong>{formatCurrency(analytics.creditLimitAvailable)}</strong>,
          },
        ]}
      />

      {error ? <Notice>{error}</Notice> : null}
      {notice ? <Notice>{notice}</Notice> : null}

      <div className="ff-record-grid">
        <aside className="ff-panel">
          <CollapsibleSection title="Company Information">
            <div className="ff-detail-field full">
              <span className="ff-detail-label">Contact</span>
              <strong>{customer.contact || '—'}</strong>
            </div>
            <div className="ff-detail-field full">
              <span className="ff-detail-label">Email</span>
              <span>{customer.email || '—'}</span>
            </div>
            <div className="ff-detail-field">
              <span className="ff-detail-label">City</span>
              <span>{customer.city || '—'}</span>
            </div>
            <div className="ff-detail-field">
              <span className="ff-detail-label">Open AR Balance</span>
              <span>{formatCurrency(analytics.openBillingBalance)}</span>
            </div>
          </CollapsibleSection>

          <CollapsibleSection title="Credit & Load Defaults">
            <form
              className="ff-detail-field full"
              onSubmit={(e) => void handleSaveProfile(e)}
            >
              <FormGrid>
                <SelectInput
                  label="Credit Review Status"
                  options={CREDIT_STATUS_OPTIONS}
                  value={profile.creditReviewStatus}
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, creditReviewStatus: e.target.value }))
                  }
                />
                <TextInput
                  label="Credit Limit (CAD)"
                  type="number"
                  min="0"
                  step="100"
                  value={profile.creditLimit}
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, creditLimit: e.target.value }))
                  }
                />
                <TextInput
                  label="Website"
                  placeholder="https://example.com"
                  value={profile.website}
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, website: e.target.value }))
                  }
                />
                <TextInput
                  label="Account Site"
                  placeholder="HQ"
                  value={profile.accountSite}
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, accountSite: e.target.value }))
                  }
                />
                <TextInput
                  label="Shipping Hours"
                  value={profile.shippingHours}
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, shippingHours: e.target.value }))
                  }
                />
                <TextInput
                  label="Receiving Hours"
                  value={profile.receivingHours}
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, receivingHours: e.target.value }))
                  }
                />
                <CheckboxField
                  label="Pickup Appt Required"
                  checked={profile.pickupAppointmentRequired}
                  onChange={(e) =>
                    setProfile((p) => ({
                      ...p,
                      pickupAppointmentRequired: e.target.checked,
                    }))
                  }
                />
                <CheckboxField
                  label="Delivery Appt Required"
                  checked={profile.deliveryAppointmentRequired}
                  onChange={(e) =>
                    setProfile((p) => ({
                      ...p,
                      deliveryAppointmentRequired: e.target.checked,
                    }))
                  }
                />
              </FormGrid>

              <div style={{ marginTop: 12 }}>
                <TextAreaField
                  label="Load Entry Internal Notes"
                  rows={3}
                  placeholder="e.g. Always advise carriers that steel-toed boots are required."
                  value={profile.internalNotes}
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, internalNotes: e.target.value }))
                  }
                />
              </div>

              <FormActions
                submitLabel={saving ? 'Saving…' : 'Save Account Defaults'}
                submitting={saving}
              />
            </form>
          </CollapsibleSection>
        </aside>

        <section className="ff-panel">
          <TabBar tabs={ACCOUNT_TABS} activeTab={activeTab} onChange={setActiveTab} />

          {activeTab === 'loads' ? (
            <div className="ff-tab-body">
              <h3 style={{ margin: '0 0 12px' }}>Booked Load Revenue by Mode (TMS)</h3>
              {analytics.revenueByMode.length === 0 ? (
                <div className="ff-muted" style={{ marginBottom: 20 }}>
                  No booked loads for this customer yet.
                </div>
              ) : (
                <svg
                  viewBox="0 0 560 190"
                  role="img"
                  aria-label="Booked Load Revenue by Mode chart"
                  style={{ width: '100%', maxHeight: 210, marginBottom: 20 }}
                >
                  {analytics.revenueByMode.map((pt, idx) => {
                    const barWidth = 84
                    const gap = 36
                    const x = 36 + idx * (barWidth + gap)
                    const height = Math.max(8, (Number(pt.revenue) / maxModeRev) * 120)
                    const y = 148 - height
                    return (
                      <g key={pt.mode}>
                        <rect
                          x={x}
                          y={y}
                          width={barWidth}
                          height={height}
                          rx={4}
                          fill={BAR_COLORS[idx % BAR_COLORS.length]}
                        />
                        <text
                          x={x + barWidth / 2}
                          y={y - 6}
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight="600"
                          fill="currentColor"
                        >
                          {formatCurrency(pt.revenue)}
                        </text>
                        <text
                          x={x + barWidth / 2}
                          y={168}
                          textAnchor="middle"
                          fontSize="11"
                          fill="#6c7d92"
                        >
                          {pt.mode} ({pt.loadCount})
                        </text>
                      </g>
                    )
                  })}
                </svg>
              )}

              <h3 style={{ margin: '0 0 12px' }}>
                Customer Loads ({analytics.loads.length})
              </h3>
              <DataTable
                columns={loadColumns}
                data={analytics.loads}
                getRowKey={(l) => l.id}
                emptyMessage="No loads booked for this account yet."
              />
            </div>
          ) : null}

          {activeTab === 'operations' ? (
            <div className="ff-tab-body">
              <div className="ff-metrics" style={{ marginBottom: 18 }}>
                <MetricCard label="Total loads" value={analytics.totalLoads} />
                <MetricCard label="Delivered" value={analytics.deliveredLoads} />
                <MetricCard label="Delivery completion" value={`${deliveryRate}%`} />
                <MetricCard
                  label="Booked revenue"
                  value={formatCurrency(analytics.totalBookedRevenue)}
                />
              </div>

              <h3 style={{ margin: '0 0 12px' }}>
                Pickup / Delivery Performance (TMS)
              </h3>
              <svg
                viewBox="0 0 560 190"
                role="img"
                aria-label="Pickup and Delivery Performance chart"
                style={{ width: '100%', maxHeight: 210 }}
              >
                {perfBars.map((bar, idx) => {
                  const barWidth = 96
                  const gap = 30
                  const x = 32 + idx * (barWidth + gap)
                  const height = Math.max(6, (bar.count / maxPerf) * 120)
                  const y = 148 - height
                  return (
                    <g key={bar.label}>
                      <rect
                        x={x}
                        y={y}
                        width={barWidth}
                        height={height}
                        rx={4}
                        fill={bar.color}
                      />
                      <text
                        x={x + barWidth / 2}
                        y={y - 6}
                        textAnchor="middle"
                        fontSize="12"
                        fontWeight="700"
                        fill="currentColor"
                      >
                        {bar.count}
                      </text>
                      <text
                        x={x + barWidth / 2}
                        y={168}
                        textAnchor="middle"
                        fontSize="10"
                        fill="#6c7d92"
                      >
                        {bar.label}
                      </text>
                    </g>
                  )
                })}
              </svg>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  )
}
