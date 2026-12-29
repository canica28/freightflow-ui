import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DashboardPage } from './index'
import * as dashboardApi from './dashboardApi'

vi.mock('./dashboardApi')

describe('DashboardPage', () => {
  it('shows empty state with zero metrics when API returns no loads', async () => {
    vi.mocked(dashboardApi.listDashboardLoads).mockResolvedValueOnce([])
    vi.mocked(dashboardApi.listDashboardCustomers).mockResolvedValueOnce([])
    vi.mocked(dashboardApi.listDashboardCarriers).mockResolvedValueOnce([])
    vi.mocked(dashboardApi.listDashboardDrivers).mockResolvedValueOnce([])

    render(<DashboardPage />)

    expect(
      await screen.findByText('No loads yet. Click "+ New load" to create one.'),
    ).toBeInTheDocument()
    expect(screen.queryByText('Maple Retail')).not.toBeInTheDocument()
    expect(screen.queryByText('LD-1001')).not.toBeInTheDocument()
  })

  it('renders live metrics and recent loads from the API', async () => {
    vi.mocked(dashboardApi.listDashboardLoads).mockResolvedValueOnce([
      {
        id: 'l-1',
        loadNumber: 'LD-1001',
        customerId: 'c-1',
        customer: 'Real Customer',
        reference: 'PO-900',
        origin: 'Toronto, ON',
        destination: 'Montreal, QC',
        pickup: '2026-12-01',
        delivery: '2026-12-02',
        equipment: 'Dry Van',
        commodity: 'Electronics',
        weight: 20000,
        carrierId: 'ca-1',
        carrier: 'Real Carrier',
        driverId: 'd-1',
        driver: 'Real Driver',
        status: 'In transit',
        revenue: 3000,
        cost: 2200,
        extra: 100,
        pod: false,
      },
    ])
    vi.mocked(dashboardApi.listDashboardCustomers).mockResolvedValueOnce([])
    vi.mocked(dashboardApi.listDashboardCarriers).mockResolvedValueOnce([])
    vi.mocked(dashboardApi.listDashboardDrivers).mockResolvedValueOnce([])

    render(<DashboardPage />)

    expect(await screen.findByText('Real Customer')).toBeInTheDocument()
    expect(screen.getByText('Real Carrier')).toBeInTheDocument()
    expect(screen.getAllByText('$3,000').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('$700').length).toBeGreaterThanOrEqual(1)
  })
})
