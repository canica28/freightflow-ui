import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../app/auth/useAuth'
import { useTheme } from '../app/theme/useTheme'

interface NavMenuLink {
  to: string
  label: string
}

interface NavItem {
  to: string
  label: string
  end?: boolean
  menu?: NavMenuLink[]
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Home', end: true },
  {
    to: '/customers',
    label: 'Accounts',
    menu: [
      { to: '/customers/new', label: '+ New Account' },
      { to: '/customers', label: 'View All Accounts' },
    ],
  },
  {
    to: '/carriers',
    label: 'Carriers',
    menu: [
      { to: '/carriers/new', label: '+ New Carrier' },
      { to: '/carriers', label: 'View All Carriers' },
    ],
  },
  {
    to: '/loads',
    label: 'Loads',
    menu: [
      { to: '/loads/new', label: '+ New Load' },
      { to: '/loads', label: 'View All Loads' },
    ],
  },
  { to: '/customer-quotes', label: 'Customer Quotes' },
  { to: '/carrier-quotes', label: 'Carrier Quotes' },
  { to: '/billings', label: 'Billings' },
  { to: '/payables', label: 'Payables' },
  { to: '/shipments', label: 'Shipments' },
  { to: '/finance', label: 'Finance' },
]

export function AppLayout({ children }: { children?: ReactNode }) {
  const { theme, toggleTheme } = useTheme()
  const { user, isAdmin, logout } = useAuth()
  const navigate = useNavigate()
  const [globalQuery, setGlobalQuery] = useState('')
  const [openMenu, setOpenMenu] = useState<string | null>(null)
  const [quickCreateOpen, setQuickCreateOpen] = useState(false)
  const navRef = useRef<HTMLDivElement | null>(null)

  const navItems: NavItem[] = isAdmin
    ? [...NAV_ITEMS, { to: '/employees', label: 'Employees' }]
    : NAV_ITEMS

  const roleDisplay =
    user?.role === 'ADMIN'
      ? 'Admin'
      : user?.role === 'OPERATION_MANAGER'
        ? 'Operation Manager'
        : user?.role === 'DISPATCHER'
          ? 'Dispatcher'
          : ''

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null)
        setQuickCreateOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  function handleGlobalSearch(e: FormEvent) {
    e.preventDefault()
    const q = globalQuery.trim()
    navigate(q ? `/loads?q=${encodeURIComponent(q)}` : '/loads')
  }

  return (
    <div className="ff-shell" ref={navRef}>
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
          <div className="ff-nav-item">
            <button
              type="button"
              className="ff-btn-primary"
              style={{ padding: '7px 12px', fontSize: 12 }}
              aria-expanded={quickCreateOpen}
              onClick={() => {
                setQuickCreateOpen((prev) => !prev)
                setOpenMenu(null)
              }}
            >
              + New ▾
            </button>
            {quickCreateOpen ? (
              <div className="ff-dropdown-menu right" role="menu">
                <Link
                  to="/loads/new"
                  className="ff-dropdown-item"
                  role="menuitem"
                  onClick={() => setQuickCreateOpen(false)}
                >
                  + New Load
                </Link>
                <Link
                  to="/customers/new"
                  className="ff-dropdown-item"
                  role="menuitem"
                  onClick={() => setQuickCreateOpen(false)}
                >
                  + New Account
                </Link>
                <Link
                  to="/carriers/new"
                  className="ff-dropdown-item"
                  role="menuitem"
                  onClick={() => setQuickCreateOpen(false)}
                >
                  + New Carrier
                </Link>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            className="ff-btn-secondary"
            style={{ padding: '7px 11px', fontSize: 12 }}
            onClick={toggleTheme}
          >
            {theme === 'light' ? 'Dark' : 'Light'}
          </button>
          {user ? (
            <>
              <span className="ff-muted">
                {user.fullName} · {roleDisplay}
              </span>
              <button
                type="button"
                className="ff-btn-secondary"
                style={{ padding: '7px 11px', fontSize: 12 }}
                onClick={() => {
                  logout()
                  navigate('/auth', { replace: true })
                }}
              >
                Sign out
              </button>
            </>
          ) : null}
        </div>
      </header>

      <nav className="ff-appnav" aria-label="Main navigation">
        <span className="ff-appnav-title">Transportation</span>
        {navItems.map((item) => (
          <div
            key={item.to}
            className="ff-nav-item"
            onMouseEnter={() => {
              if (item.menu) setOpenMenu(item.to)
            }}
            onMouseLeave={() => {
              if (openMenu === item.to) setOpenMenu(null)
            }}
          >
            <NavLink
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                isActive ? 'ff-appnav-link active' : 'ff-appnav-link'
              }
            >
              {item.label}
            </NavLink>
            {item.menu ? (
              <>
                <button
                  type="button"
                  className="ff-nav-caret"
                  aria-label={`${item.label} menu`}
                  aria-expanded={openMenu === item.to}
                  onClick={() =>
                    setOpenMenu((prev) => (prev === item.to ? null : item.to))
                  }
                >
                  ▾
                </button>
                {openMenu === item.to ? (
                  <div className="ff-dropdown-menu" role="menu">
                    {item.menu.map((sub) => (
                      <Link
                        key={sub.to}
                        to={sub.to}
                        className="ff-dropdown-item"
                        role="menuitem"
                        onClick={() => setOpenMenu(null)}
                      >
                        {sub.label}
                      </Link>
                    ))}
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
        ))}
      </nav>

      <main className="ff-main">
        <article className="ff-content">{children ?? <Outlet />}</article>
      </main>
    </div>
  )
}
