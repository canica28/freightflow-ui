import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { LoadDetailPage } from './LoadDetailPage'
import * as loadsApi from './loadsApi'
import type { Load } from '../../shared/types'

vi.mock('./loadsApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./loadsApi')>()
  return {
    ...actual,
    getLoad: vi.fn(),
    listLoadEvents: vi.fn(),
    listLoadDocuments: vi.fn(),
    listLoadCustomerQuotes: vi.fn().mockResolvedValue([]),
    listLoadCarrierQuotes: vi.fn().mockResolvedValue([]),
    updateLoadStatus: vi.fn(),
    cloneLoad: vi.fn(),
  }
})

const SAMPLE_LOAD: Load = {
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
  carrierEmail: 'dispatch@northstar.com',
  driverName: 'Alex Morgan',
  driverPhone: '416-555-0103',
  status: 'Carrier assigned',
  revenue: 2500,
  cost: 2100,
  extra: 50,
  pod: false,
  specialInstructions: 'Tarps and straps needed',
  postingDescription: 'Flatbed needed for pallets',
}

describe('LoadDetailPage', () => {
  it('renders Lightning record header, chevron path, details, and documents tab', async () => {
    vi.mocked(loadsApi.getLoad).mockResolvedValueOnce(SAMPLE_LOAD)
    vi.mocked(loadsApi.listLoadEvents).mockResolvedValueOnce([])
    vi.mocked(loadsApi.listLoadDocuments).mockResolvedValueOnce([
      {
        id: 'doc-1',
        loadId: 'l-1',
        documentType: 'POD',
        fileName: 'signed-pod.pdf',
        contentType: 'application/pdf',
        fileSize: 2048,
        uploadedAt: '2026-12-02T14:00:00Z',
      },
    ])

    render(
      <MemoryRouter initialEntries={['/loads/l-1']}>
        <Routes>
          <Route path="/loads/:id" element={<LoadDetailPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'LD-1001' })).toBeInTheDocument()
    expect(screen.getByText('Tarps and straps needed')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mark Dispatched' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'Documents' }))
    expect(screen.getByTitle('Rate Confirmation PDF')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'View BOL' }))
    expect(screen.getByTitle('Bill of Lading PDF')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'Attachments' }))
    expect(screen.getByText('signed-pod.pdf')).toBeInTheDocument()
  })
})
