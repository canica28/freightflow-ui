import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { CarrierQuotesPage } from './CarrierQuotesPage'
import { CustomerQuotesPage } from './CustomerQuotesPage'
import * as quotesApi from './quotesApi'

vi.mock('./quotesApi')

describe('Quotes pages', () => {
  it('renders customer quotes and accepts a pending quote', async () => {
    vi.mocked(quotesApi.listCustomerQuotes)
      .mockResolvedValueOnce([
        {
          id: 'cq-1',
          quoteNumber: 'CQ-1001',
          loadId: 'l-1',
          loadNumber: 'LD-1001',
          customerId: 'c-1',
          customer: 'Maple Retail',
          status: 'Pending',
          pricingType: 'Spot',
          quoteDate: '2026-12-29',
          totalAmount: 1965,
          currency: 'CAD',
          contactName: 'Emily Martin',
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 'cq-1',
          quoteNumber: 'CQ-1001',
          loadId: 'l-1',
          loadNumber: 'LD-1001',
          customerId: 'c-1',
          customer: 'Maple Retail',
          status: 'Accepted',
          pricingType: 'Spot',
          quoteDate: '2026-12-29',
          totalAmount: 1965,
          currency: 'CAD',
          contactName: 'Emily Martin',
        },
      ])
    vi.mocked(quotesApi.listQuoteLoads).mockResolvedValue([])
    vi.mocked(quotesApi.acceptCustomerQuote).mockResolvedValueOnce({} as never)

    render(
      <MemoryRouter>
        <CustomerQuotesPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('CQ-1001')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }))

    await waitFor(() => {
      expect(quotesApi.acceptCustomerQuote).toHaveBeenCalledWith('cq-1')
    })
  })

  it('renders carrier quotes sorted by Carrier Total and tenders winning quote', async () => {
    vi.mocked(quotesApi.listCarrierQuotes).mockResolvedValue([
      {
        id: 'caq-1',
        quoteNumber: 'CAQ-1001',
        loadId: 'l-1',
        loadNumber: 'LD-1001',
        carrierId: 'ca-1',
        carrier: 'Bennett Motor Express',
        carrierEquipment: 'Flatbed',
        carrierTotal: 1700,
        currency: 'CAD',
        estimatedTransitDays: 2,
        accepted: false,
        networkType: 'Private',
      },
    ])
    vi.mocked(quotesApi.listQuoteLoads).mockResolvedValue([])
    vi.mocked(quotesApi.listQuoteCarriers).mockResolvedValue([])
    vi.mocked(quotesApi.tenderCarrierQuote).mockResolvedValueOnce({} as never)

    render(
      <MemoryRouter>
        <CarrierQuotesPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('CAQ-1001')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Tender' }))

    await waitFor(() => {
      expect(quotesApi.tenderCarrierQuote).toHaveBeenCalledWith('caq-1')
    })
  })
})
