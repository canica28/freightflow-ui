import { MemoryRouter } from 'react-router-dom'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CarriersPage } from './index'
import * as carriersApi from './carriersApi'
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

describe('CarriersPage', () => {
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

  it('creates a new carrier through the modal form', async () => {
    vi.mocked(carriersApi.listCarriers).mockResolvedValueOnce([SAMPLE_CARRIERS[0]])
    vi.mocked(carriersApi.createCarrier).mockResolvedValueOnce({
      id: 'ca-3',
      name: 'Boreal Haulage',
      contact: 'Taylor Reed',
      email: 'taylor@boreal.com',
      phone: '905-555-0110',
      equipment: 'Flatbed',
      expiry: '2028-03-01',
    })

    render(
      <MemoryRouter>
        <CarriersPage />
      </MemoryRouter>,
    )
    await screen.findByText('Northstar Transport')

    fireEvent.click(screen.getByRole('button', { name: '+ Add carrier' }))

    fireEvent.change(screen.getByLabelText('Legal company name'), {
      target: { value: 'Boreal Haulage' },
    })
    fireEvent.change(screen.getByLabelText('Dispatch contact'), {
      target: { value: 'Taylor Reed' },
    })
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'taylor@boreal.com' },
    })
    fireEvent.change(screen.getByLabelText('Phone'), {
      target: { value: '905-555-0110' },
    })
    fireEvent.change(screen.getByLabelText('Equipment'), {
      target: { value: 'Flatbed' },
    })
    fireEvent.change(screen.getByLabelText('Insurance expiry'), {
      target: { value: '2028-03-01' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Save carrier' }))

    expect(await screen.findByText('Boreal Haulage')).toBeInTheDocument()
    expect(carriersApi.createCarrier).toHaveBeenCalledWith({
      name: 'Boreal Haulage',
      contact: 'Taylor Reed',
      email: 'taylor@boreal.com',
      phone: '905-555-0110',
      equipment: 'Flatbed',
      expiry: '2028-03-01',
      active: true,
    })
  })

  it('deletes an existing carrier from the row modal', async () => {
    vi.mocked(carriersApi.listCarriers).mockResolvedValueOnce(SAMPLE_CARRIERS)
    vi.mocked(carriersApi.deleteCarrier).mockResolvedValueOnce(undefined)

    render(
      <MemoryRouter>
        <CarriersPage />
      </MemoryRouter>,
    )
    fireEvent.click(await screen.findByText('Dispatch Team'))

    expect(screen.getByRole('dialog', { name: 'Edit Northstar Transport' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Delete carrier' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirm delete' }))

    await waitFor(() => {
      expect(carriersApi.deleteCarrier).toHaveBeenCalledWith('ca-1')
    })
    expect(screen.queryByText('Northstar Transport')).not.toBeInTheDocument()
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
