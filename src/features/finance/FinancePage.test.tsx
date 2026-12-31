import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FinancePage } from './index'
import * as financeApi from './financeApi'

vi.mock('./financeApi')

const SAMPLE_SUMMARY: financeApi.FinanceSummary = {
  assignedLoadCount: 1,
  assignedRevenue: 2500,
  carrierCosts: 2100,
  directCosts: 50,
  grossMargin: 350,
  marginPercent: 14.0,
  loads: [
    {
      id: 'l-1',
      loadNumber: 'LD-1001',
      customerId: 'c-1',
      customer: 'Maple Retail',
      reference: 'PO-101',
      origin: 'Brampton, ON',
      destination: 'Montreal, QC',
      pickup: '2026-12-01',
      delivery: '2026-12-02',
      equipment: 'Dry Van',
      commodity: 'General merchandise',
      weight: 38000,
      carrierId: 'ca-1',
      carrier: 'Northstar Transport',
      driverName: 'Alex Morgan',
      driverPhone: '416-555-0103',
      status: 'In transit',
      revenue: 2500,
      cost: 2100,
      extra: 50,
      pod: false,
    },
  ],
}

describe('FinancePage', () => {
  it('renders financial KPI cards and load profitability rows', async () => {
    vi.mocked(financeApi.getFinanceSummary).mockResolvedValueOnce(SAMPLE_SUMMARY)

    render(<FinancePage />)

    expect(await screen.findByText('LD-1001')).toBeInTheDocument()
    expect(screen.getAllByText('$2,500').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('$350 (14.0%)')).toBeInTheDocument()
    expect(screen.getByText('14.0% margin')).toBeInTheDocument()
  })

  it('updates load rates via the rate & margin modal', async () => {
    vi.mocked(financeApi.getFinanceSummary)
      .mockResolvedValueOnce(SAMPLE_SUMMARY)
      .mockResolvedValueOnce({
        ...SAMPLE_SUMMARY,
        assignedRevenue: 3000,
        grossMargin: 850,
        marginPercent: 28.33,
      })
    vi.mocked(financeApi.updateLoadRates).mockResolvedValueOnce({
      ...SAMPLE_SUMMARY.loads[0],
      revenue: 3000,
    })

    render(<FinancePage />)
    fireEvent.click(await screen.findByText('LD-1001'))

    fireEvent.change(screen.getByLabelText('Customer rate (CAD)'), {
      target: { value: '3000' },
    })
    expect(screen.getByText('$850 (28.3%)')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Update rates' }))

    await waitFor(() => {
      expect(financeApi.updateLoadRates).toHaveBeenCalledWith('l-1', {
        revenue: 3000,
        cost: 2100,
        extra: 50,
      })
    })
  })
})
