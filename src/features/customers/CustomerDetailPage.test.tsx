import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { CustomerDetailPage } from './CustomerDetailPage'
import * as customersApi from './customersApi'

vi.mock('./customersApi')

describe('CustomerDetailPage', () => {
  it('renders credit limit, load defaults, revenue-by-mode chart, and operations performance chart', async () => {
    vi.mocked(customersApi.getCustomerAnalytics).mockResolvedValueOnce({
      customer: {
        id: 'c-1',
        name: 'Certainteed',
        contact: 'Jason Skorczewski',
        phone: '8002338990',
        email: 'ops@certainteed.com',
        city: 'Toronto, ON',
        terms: 'Net 30',
        website: 'www.certainteed.com',
        accountSite: 'HQ',
        creditReviewStatus: 'Approved',
        creditLimit: 789611,
        internalNotes: 'Steel-toed boots required for all drivers',
        shippingHours: '00:01-23:59',
        receivingHours: '00:01-23:59',
        pickupAppointmentRequired: true,
        deliveryAppointmentRequired: true,
      },
      totalLoads: 2,
      deliveredLoads: 1,
      activeLoads: 1,
      unassignedLoads: 0,
      podReceivedLoads: 1,
      totalBookedRevenue: 4250,
      openBillingBalance: 0,
      creditLimitAvailable: 789611,
      revenueByMode: [
        { mode: 'Flatbed', loadCount: 1, revenue: 2400 },
        { mode: 'Dry Van', loadCount: 1, revenue: 1850 },
      ],
      loads: [
        {
          id: 'l-1',
          loadNumber: 'LD-10570',
          customerId: 'c-1',
          customer: 'Certainteed',
          origin: 'Denver, CO',
          destination: 'Seattle, WA',
          pickup: '2026-12-20',
          delivery: '2026-12-22',
          equipment: 'Flatbed',
          commodity: 'Building materials',
          weight: 42000,
          status: 'Delivered',
          revenue: 2400,
          cost: 1900,
          extra: 0,
          pod: true,
        },
      ],
    })

    render(
      <MemoryRouter initialEntries={['/customers/c-1']}>
        <Routes>
          <Route path="/customers/:id" element={<CustomerDetailPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Certainteed' })).toBeInTheDocument()
    expect(screen.getByLabelText('Booked Load Revenue by Mode chart')).toBeInTheDocument()
    expect(screen.getByText('LD-10570')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'Operations & Performance' }))
    expect(screen.getByLabelText('Pickup and Delivery Performance chart')).toBeInTheDocument()
    expect(screen.getByText('50.0%')).toBeInTheDocument()
  })
})
