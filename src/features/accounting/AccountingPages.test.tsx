import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { BillingsPage } from './BillingsPage'
import { PayablesPage } from './PayablesPage'
import * as accountingApi from './accountingApi'

vi.mock('./accountingApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./accountingApi')>()
  return {
    ...actual,
    listBillings: vi.fn(),
    updateBillingStatus: vi.fn(),
    listPayables: vi.fn(),
    updatePayable: vi.fn(),
    listAccountingLoads: vi.fn(),
    listPayableLoadDocuments: vi.fn(),
  }
})

describe('Accounting pages', () => {
  it('renders billings and marks an invoice Paid', async () => {
    vi.mocked(accountingApi.listBillings).mockResolvedValue([
      {
        id: 'b-1',
        billingNumber: 'INV-1001',
        loadId: 'l-1',
        loadNumber: 'LD-1001',
        customerId: 'c-1',
        customer: 'Maple Retail',
        billingType: 'Invoice',
        billingDate: '2026-12-29',
        totalAmount: 2500,
        amountPaid: 0,
        balance: 2500,
        currency: 'CAD',
        status: 'Sent',
      },
    ])
    vi.mocked(accountingApi.listAccountingLoads).mockResolvedValue([])
    vi.mocked(accountingApi.updateBillingStatus).mockResolvedValueOnce({} as never)

    render(
      <MemoryRouter>
        <BillingsPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('INV-1001')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Mark Paid' }))

    await waitFor(() => {
      expect(accountingApi.updateBillingStatus).toHaveBeenCalledWith('b-1', 'Paid')
    })
  })

  it('opens the Settlement Console with chevron path and variance display', async () => {
    vi.mocked(accountingApi.listPayables).mockResolvedValue([
      {
        id: 'p-1',
        payableNumber: 'PAY-1001',
        loadId: 'l-1',
        loadNumber: 'LD-1001',
        carrierId: 'ca-1',
        carrier: 'Bennett Motor Express',
        settlementStatus: 'Documents Received',
        vendorInvoiceNumber: '9949949',
        vendorInvoiceDate: '2026-12-29',
        paymentTerms: 'Net 30',
        agreedTotal: 1700,
        settlementTotal: 1850,
        variance: 150,
        varianceReason: 'Detention',
        currency: 'CAD',
      },
    ])
    vi.mocked(accountingApi.listAccountingLoads).mockResolvedValue([])
    vi.mocked(accountingApi.listPayableLoadDocuments).mockResolvedValueOnce([])

    render(
      <MemoryRouter>
        <PayablesPage />
      </MemoryRouter>,
    )

    fireEvent.click(await screen.findByText('PAY-1001'))
    expect(
      screen.getByRole('dialog', { name: 'Settlement Console — PAY-1001' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Mark Approved for Payment' }),
    ).toBeInTheDocument()
  })
})
