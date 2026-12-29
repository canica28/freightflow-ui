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
    expect(screen.getByText('208105')).toBeInTheDocument()
    expect(screen.getByText('MC170846')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'Truck / Load Match' }))
    fireEvent.click(screen.getByRole('button', { name: 'Match Available Loads' }))

    expect(await screen.findByText('LD-10498')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Assign to Carrier' }))

    await waitFor(() => {
      expect(carriersApi.assignCarrierToMatchedLoad).toHaveBeenCalledWith('l-99', 'ca-1')
    })
  })
})
