import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { CarrierFormPage } from './CarrierFormPage'
import * as carriersApi from './carriersApi'
import { CarriersPage } from './index'
import type { Carrier } from '../../shared/types'

vi.mock('./carriersApi')

const SAMPLE_CARRIERS: Carrier[] = [
  {
    id: 'ca-1',
    name: 'Northstar Transport',
    contact: 'Dispatch Team',
    email: 'dispatch@example.com',
    phone: '416-555-0101',
    equipment: 'Dry Van',
    expiry: '2027-07-01',
  },
  {
    id: 'ca-2',
    name: 'Atlas Freight',
    contact: 'Operations',
    email: 'ops@example.com',
    phone: '647-555-0102',
    equipment: 'Reefer',
    expiry: '2027-04-01',
  },
]

describe('CarriersPage & CarrierFormPage', () => {
  it('loads and displays carriers in the table', async () => {
    vi.mocked(carriersApi.listCarriers).mockResolvedValueOnce(SAMPLE_CARRIERS)

    render(
      <MemoryRouter>
        <CarriersPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Northstar Transport')).toBeInTheDocument()
    expect(screen.getByText('Atlas Freight')).toBeInTheDocument()
    expect(screen.getByText('2 carriers')).toBeInTheDocument()
  })

  it('creates a carrier with multiple equipments and insurance on CarrierFormPage', async () => {
    vi.mocked(carriersApi.createCarrier).mockResolvedValueOnce({
      id: 'ca-3',
      name: 'Boreal Haulage',
      contact: 'Taylor Reed',
      email: 'taylor@boreal.com',
      phone: '905-555-0110',
      equipment: 'Dry Van, Flatbed',
      expiry: '2028-03-01',
    })

    render(
      <MemoryRouter initialEntries={['/carriers/new']}>
        <Routes>
          <Route path="/carriers/new" element={<CarrierFormPage />} />
          <Route path="/carriers/:id" element={<div>Carrier Profile</div>} />
        </Routes>
      </MemoryRouter>,
    )

    fireEvent.change(screen.getByLabelText('Legal company name'), { target: { value: 'Boreal Haulage' } })
    fireEvent.change(screen.getByLabelText('Dispatch contact'), { target: { value: 'Taylor Reed' } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'taylor@boreal.com' } })
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '905-555-0110' } })
    fireEvent.change(screen.getByLabelText('General insurance limit'), { target: { value: '2000000' } })
    fireEvent.change(screen.getByLabelText('General insurance expiration'), { target: { value: '2028-03-01' } })
    fireEvent.change(screen.getByLabelText('General insurance provider'), { target: { value: 'Intact Insurance' } })
    fireEvent.change(screen.getByLabelText('General insurance policy number'), { target: { value: '5IM590189' } })

    fireEvent.click(screen.getByRole('button', { name: 'Save carrier' }))

    expect(await screen.findByText('Carrier Profile')).toBeInTheDocument()
    expect(carriersApi.createCarrier).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Boreal Haulage',
        insurance: expect.objectContaining({
          currency: 'CAD',
          general: {
            limit: 2000000,
            expiry: '2028-03-01',
            provider: 'Intact Insurance',
            policyNumber: '5IM590189',
          },
        }),
      }),
    )
  })

  it('looks up carrier via FMCSA MC number on CarrierFormPage and pre-populates form', async () => {
    vi.mocked(carriersApi.lookupCarrierByMc).mockResolvedValueOnce({
      mcNumber: 'MC170846',
      dotNumber: '208105',
      legalName: 'MANSUR TRUCKING INC',
      dbaName: null,
      phone: '6087548442',
      address: '123 MAIN ST, JANESVILLE, WI 53545, US',
      allowedToOperate: true,
      operatingStatus: 'Active',
      authorityStatus: 'Active',
      safetyRating: 'Satisfactory',
      bipdInsuranceOnFile: '1000',
      totalPowerUnits: 10,
      totalDrivers: 12,
    })

    render(
      <MemoryRouter initialEntries={['/carriers/new']}>
        <Routes>
          <Route path="/carriers/new" element={<CarrierFormPage />} />
        </Routes>
      </MemoryRouter>,
    )

    fireEvent.change(screen.getByLabelText('FMCSA MC number lookup'), {
      target: { value: 'MC170846' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Lookup MC #' }))

    expect(
      await screen.findByRole('dialog', { name: 'FMCSA Carrier Found — Confirm Details' }),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm & Pre-populate' }))

    expect(screen.getByLabelText('Legal company name')).toHaveValue('MANSUR TRUCKING INC')
    expect(screen.getByLabelText('Phone')).toHaveValue('(608) 754-8442')
    expect(screen.getByLabelText('MC Number')).toHaveValue('MC170846')
    expect(screen.getByLabelText('US DOT Number')).toHaveValue('208105')
  })

  it('displays an error notice when loading carriers fails', async () => {
    vi.mocked(carriersApi.listCarriers).mockRejectedValueOnce(new Error('API unavailable'))

    render(
      <MemoryRouter>
        <CarriersPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText(/API unavailable/)).toBeInTheDocument()
  })
})
