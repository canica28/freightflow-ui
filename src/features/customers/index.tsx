import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Button,
  DataTable,
  Notice,
  PageHeader,
  Panel,
  Spinner,
} from '../../shared/components'
import type { DataTableColumn } from '../../shared/components'
import type { Customer } from '../../shared/types'
import { formatContactNumber } from '../../shared/utils'
import { listCustomers } from './customersApi'

export function CustomersPage() {
  const navigate = useNavigate()
  const [customers, setCustomers] = useState<Customer[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const fetchCustomers = useCallback(async (query: string) => {
    setLoading(true)
    setLoadError(null)
    try {
      const data = await listCustomers(query)
      setCustomers(data)
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Unable to load customers. Make sure freightflow-api is running.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchCustomers(search)
    }, 200)
    return () => window.clearTimeout(timer)
  }, [search, fetchCustomers])

  const columns: DataTableColumn<Customer>[] = [
    {
      key: 'name',
      header: 'Company',
      className: 'ff-link',
      render: (c) => (
        <Link
          to={`/customers/${c.id}`}
          className="ff-link"
          style={{ textDecoration: 'none' }}
          onClick={(e) => e.stopPropagation()}
        >
          {c.name}
        </Link>
      ),
    },
    { key: 'contact', header: 'Contact', render: (c) => c.contact || '—' },
    {
      key: 'phone',
      header: 'Contact number',
      render: (c) => formatContactNumber(c.phone) || '—',
    },
    { key: 'email', header: 'Email', render: (c) => c.email || '—' },
    { key: 'city', header: 'City', render: (c) => c.city || '—' },
    { key: 'terms', header: 'Payment terms', render: (c) => c.terms || 'Net 30' },
    { key: 'createdBy', header: 'Added By', render: (c) => c.createdByName || '—' },
  ]

  return (
    <div>
      <PageHeader
        title="Accounts"
        subtitle="Manage your customer directory."
        action={<Button onClick={() => navigate('/customers/new')}>+ New Account</Button>}
      />

      <div className="ff-toolbar">
        <input
          className="ff-input"
          type="search"
          placeholder="Search company, contact, email or city"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search customers"
        />
      </div>

      {loadError ? (
        <Notice>
          <span>{loadError} </span>
          <button
            type="button"
            className="ff-btn-secondary"
            onClick={() => void fetchCustomers(search)}
          >
            Retry
          </button>
        </Notice>
      ) : null}

      <Panel
        title={
          loading
            ? 'Accounts'
            : `${customers.length} ${customers.length === 1 ? 'customer' : 'customers'}`
        }
        action={loading ? <Spinner /> : undefined}
      >
        <DataTable
          columns={columns}
          data={customers}
          getRowKey={(c) => c.id}
          onRowClick={(c) => navigate(`/customers/${c.id}`)}
          emptyMessage={
            loading
              ? 'Loading accounts…'
              : search.trim()
                ? 'No accounts match your search.'
                : 'No accounts yet. Click "+ New Account" to create one.'
          }
        />
      </Panel>
    </div>
  )
}
