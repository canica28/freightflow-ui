import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Button,
  DataTable,
  Notice,
  PageHeader,
  Panel,
  Spinner,
  StatusTag,
} from '../../shared/components'
import type { DataTableColumn } from '../../shared/components'
import type { Carrier } from '../../shared/types'
import { formatContactNumber } from '../../shared/utils'
import { listCarriers } from './carriersApi'

export function CarriersPage() {
  const navigate = useNavigate()
  const [carriers, setCarriers] = useState<Carrier[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const fetchCarriers = useCallback(async (query: string) => {
    setLoading(true)
    setLoadError(null)
    try {
      const data = await listCarriers(query)
      setCarriers(data)
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Unable to load carriers. Make sure freightflow-api is running.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchCarriers(search)
    }, 200)
    return () => window.clearTimeout(timer)
  }, [search, fetchCarriers])

  const columns: DataTableColumn<Carrier>[] = [
    {
      key: 'name',
      header: 'Company',
      className: 'ff-link',
      render: (c) => (
        <Link
          to={`/carriers/${c.id}`}
          className="ff-link"
          style={{ textDecoration: 'none' }}
          onClick={(e) => e.stopPropagation()}
        >
          {c.name}
        </Link>
      ),
    },
    { key: 'contact', header: 'Contact', render: (c) => c.contact || '—' },
    { key: 'email', header: 'Email', render: (c) => c.email || '—' },
    {
      key: 'phone',
      header: 'Phone',
      render: (c) => formatContactNumber(c.phone) || '—',
    },
    { key: 'equipment', header: 'Equipment', render: (c) => c.equipment || '—' },
    { key: 'expiry', header: 'Insurance expiry', render: (c) => c.expiry || '—' },
    { key: 'createdBy', header: 'Added By', render: (c) => c.createdByName || '—' },
    {
      key: 'status',
      header: 'Status',
      render: (c) => <StatusTag status={c.active === false ? 'Inactive' : 'Active'} />,
    },
  ]

  return (
    <div>
      <PageHeader
        title="Carriers"
        subtitle="Manage your carrier network, compliance, and insurance."
        action={<Button onClick={() => navigate('/carriers/new')}>+ New Carrier</Button>}
      />

      <div className="ff-toolbar">
        <input
          className="ff-input"
          type="search"
          placeholder="Search company, contact, email, phone or equipment"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search carriers"
        />
      </div>

      {loadError ? (
        <Notice>
          <span>{loadError} </span>
          <button
            type="button"
            className="ff-btn-secondary"
            onClick={() => void fetchCarriers(search)}
          >
            Retry
          </button>
        </Notice>
      ) : null}

      <Panel
        title={
          loading
            ? 'Carriers'
            : `${carriers.length} ${carriers.length === 1 ? 'carrier' : 'carriers'}`
        }
        action={loading ? <Spinner /> : undefined}
      >
        <DataTable
          columns={columns}
          data={carriers}
          getRowKey={(c) => c.id}
          onRowClick={(c) => navigate(`/carriers/${c.id}`)}
          emptyMessage={
            loading
              ? 'Loading carriers…'
              : search.trim()
                ? 'No carriers match your search.'
                : 'No carriers yet. Click "+ New Carrier" to create one.'
          }
        />
      </Panel>
    </div>
  )
}
