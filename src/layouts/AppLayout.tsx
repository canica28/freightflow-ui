import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useTheme } from '../app/theme/useTheme'

interface NavItem {
  to: string
  label: string
  end?: boolean
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Home', end: true },
  { to: '/customers', label: 'Accounts' },
  { to: '/carriers', label: 'Carriers' },
  { to: '/drivers', label: 'Drivers' },
  { to: '/loads', label: 'Loads' },
  { to: '/customer-quotes', label: 'Customer Quotes' },
  { to: '/carrier-quotes', label: 'Carrier Quotes' },
  { to: '/billings', label: 'Billings' },
  { to: '/payables', label: 'Payables' },
  { to: '/shipments', label: 'Shipments' },
  { to: '/finance', label: 'Finance' },
]

export function AppLayout({ children }: { children?: ReactNode }) {
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const [globalQuery, setGlobalQuery] = useState('')

  function handleGlobalSearch(e: FormEvent) {
    e.preventDefault()
    const q = globalQuery.trim()
    navigate(q ? `/loads?q=${encodeURIComponent(q)}` : '/loads')
  }

  return (
    <div className="ff-shell">
      <header className="ff-topbar">
        <Link to="/" className="ff-topbar-brand">
          <span className="ff-brand-badge">FF</span>
          <strong>FreightFlow</strong>
        </Link>

        <form className="ff-global-search" onSubmit={handleGlobalSearch}>
          <input
            className="ff-input"
            type="search"
            placeholder="Search loads, routes, accounts or carriers…"
            value={globalQuery}
            onChange={(e) => setGlobalQuery(e.target.value)}
            aria-label="Global search"
          />
        </form>

        <div className="ff-topbar-actions">
          <button
            type="button"
            className="ff-btn-secondary"
            style={{ padding: '7px 11px', fontSize: 12 }}
            onClick={toggleTheme}
          >
            {theme === 'light' ? 'Dark' : 'Light'}
          </button>
          <span className="ff-muted">Demo Logistics · Admin</span>
        </div>
      </header>

      <nav className="ff-appnav" aria-label="Main navigation">
        <span className="ff-appnav-title">Transportation</span>
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              isActive ? 'ff-appnav-link active' : 'ff-appnav-link'
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      <main className="ff-main">
        <article className="ff-content">{children ?? <Outlet />}</article>
      </main>
    </div>
  )
}
