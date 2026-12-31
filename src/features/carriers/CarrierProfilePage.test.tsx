import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { CarrierProfilePage } from './CarrierProfilePage'
import * as carriersApi from './carriersApi'

vi.mock('./carriersApi')

describe('CarrierProfilePage', () => {
  it('displays compliance risk badges and matches available loads', async () => {
    vi.mocked(carriersApi.getCarrier).mockResolvedValueOnce({
      id: 'ca-1',
      name: 'Mansur Trucking, Inc.',
      phone: '6087548442',
      email: 'dispatch@mansur.com',
      equipment: 'Dry Van',
      active: true,
      dotNumber: '208105',
      mcNumber: 'MC170846',
      reviewStatus: 'Approved',
      safetyRating: 'Satisfactory',
      overallRisk: 'Acceptable',
      authorityRisk: 'Acceptable',
      insuranceRisk: 'Acceptable',
      safetyRisk: 'Acceptable',
      operationRisk: 'Acceptable',
      companyRisk: 'Acceptable',
      monitorCarrier: true,
    })
    vi.mocked(carriersApi.listCarrierLoads).mockResolvedValueOnce([
      {
        id: 'l-10',
        loadNumber: 'LD-10010',
        customerId: 'c-1',
        customer: 'Maple Retail',
        origin: 'Brampton, ON',
        destination: 'Montreal, QC',
        pickup: '2026-12-20',
        delivery: '2026-12-21',
        equipment: 'Dry Van',
        commodity: 'Food',
        weight: 30000,
        carrierId: 'ca-1',
        carrier: 'Mansur Trucking, Inc.',
        driverName: 'Alex Morgan',
        status: 'Delivered',
        revenue: 2500,
        cost: 2000,
        extra: 0,
        pod: true,
      },
    ])
    vi.mocked(carriersApi.listCarrierAttachments).mockResolvedValueOnce([
      {
        id: 'att-1',
        carrierId: 'ca-1',
        attachmentType: 'Certificate of Insurance',
        fileName: 'COI-2026.pdf',
        contentType: 'application/pdf',
        fileSize: 11450,
        uploadedBy: 'Admin',
        uploadedAt: '2026-12-30T12:55:00Z',
      },
    ])
    vi.mocked(carriersApi.matchTruckToLoads).mockResolvedValueOnce([
      {
        id: 'l-99',
        loadNumber: 'LD-10498',
        customerId: 'c-1',
        customer: 'Maple Retail',
        origin: 'Toronto, ON',
        destination: 'Montreal, QC',
        pickup: '2026-12-30',
        delivery: '2026-12-31',
        equipment: 'Dry Van',
        commodity: 'General',
        weight: 20000,
        status: 'Available',
        revenue: 2200,
        cost: 0,
        extra: 0,
        pod: false,
      },
    ])
    vi.mocked(carriersApi.assignCarrierToMatchedLoad).mockResolvedValueOnce({} as never)

    render(
      <MemoryRouter initialEntries={['/carriers/ca-1']}>
        <Routes>
          <Route path="/carriers/:id" element={<CarrierProfilePage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Mansur Trucking, Inc.' })).toBeInTheDocument()
    expect(screen.getAllByText('208105').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('MC170846').length).toBeGreaterThanOrEqual(1)

    // Loads tab is shown by default with chart & related loads table
    expect(screen.getByLabelText('Carrier Loads Booked chart')).toBeInTheDocument()
    expect(screen.getByText('LD-10010')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'Attachments (1)' }))
    expect(screen.getByText('COI-2026.pdf')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'Truck / Load Match' }))
    fireEvent.click(screen.getByRole('button', { name: 'Match Available Loads' }))

    expect(await screen.findByText('LD-10498')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Assign to Carrier' }))

    await waitFor(() => {
      expect(carriersApi.assignCarrierToMatchedLoad).toHaveBeenCalledWith('l-99', 'ca-1')
    })
  })
})
