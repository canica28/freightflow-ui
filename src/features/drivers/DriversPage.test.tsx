import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DriversPage } from './index'
import * as driversApi from './driversApi'
import type { Carrier, Driver } from '../../shared/types'

vi.mock('./driversApi')

const SAMPLE_CARRIERS: Carrier[] = [
  { id: 'ca-1', name: 'Northstar Transport' },
  { id: 'ca-2', name: 'Atlas Freight' },
]

const SAMPLE_DRIVERS: Driver[] = [
  {
    id: 'd-1',
    name: 'Alex Morgan',
    carrierId: 'ca-1',
    carrier: 'Northstar Transport',
    phone: '416-555-0103',
  },
  {
    id: 'd-2',
    name: 'Sam Taylor',
    carrierId: 'ca-2',
    carrier: 'Atlas Freight',
    phone: '647-555-0104',
  },
]

describe('DriversPage', () => {
  it('loads and displays drivers in the table', async () => {
    vi.mocked(driversApi.listDriverCarriers).mockResolvedValueOnce(SAMPLE_CARRIERS)
    vi.mocked(driversApi.listDrivers).mockResolvedValueOnce(SAMPLE_DRIVERS)

    render(<DriversPage />)

    expect(await screen.findByText('Alex Morgan')).toBeInTheDocument()
    expect(screen.getByText('Northstar Transport')).toBeInTheDocument()
    expect(screen.getByText('2 drivers')).toBeInTheDocument()
  })

  it('creates a new driver assigned to a carrier', async () => {
    vi.mocked(driversApi.listDriverCarriers).mockResolvedValueOnce(SAMPLE_CARRIERS)
    vi.mocked(driversApi.listDrivers).mockResolvedValueOnce([SAMPLE_DRIVERS[0]])
    vi.mocked(driversApi.createDriver).mockResolvedValueOnce({
      id: 'd-3',
      name: 'Riley Chen',
      carrierId: 'ca-2',
      carrier: 'Atlas Freight',
      phone: '905-555-0155',
    })

    render(<DriversPage />)
    await screen.findByText('Alex Morgan')

    fireEvent.click(screen.getByRole('button', { name: '+ Add driver' }))

    fireEvent.change(screen.getByLabelText('Driver name'), {
      target: { value: 'Riley Chen' },
    })
    fireEvent.change(screen.getByLabelText('Carrier'), {
      target: { value: 'ca-2' },
    })
    fireEvent.change(screen.getByLabelText('Phone'), {
      target: { value: '905-555-0155' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Save driver' }))

    expect(await screen.findByText('Riley Chen')).toBeInTheDocument()
    expect(driversApi.createDriver).toHaveBeenCalledWith({
      name: 'Riley Chen',
      carrierId: 'ca-2',
      phone: '905-555-0155',
    })
  })

  it('deletes an existing driver from the row modal', async () => {
    vi.mocked(driversApi.listDriverCarriers).mockResolvedValueOnce(SAMPLE_CARRIERS)
    vi.mocked(driversApi.listDrivers).mockResolvedValueOnce(SAMPLE_DRIVERS)
    vi.mocked(driversApi.deleteDriver).mockResolvedValueOnce(undefined)

    render(<DriversPage />)
    fireEvent.click(await screen.findByText('Alex Morgan'))

    expect(screen.getByRole('dialog', { name: 'Edit Alex Morgan' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Delete driver' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirm delete' }))

    await waitFor(() => {
      expect(driversApi.deleteDriver).toHaveBeenCalledWith('d-1')
    })
    expect(screen.queryByText('Alex Morgan')).not.toBeInTheDocument()
  })

  it('displays an error notice when loading drivers fails', async () => {
    vi.mocked(driversApi.listDriverCarriers).mockResolvedValueOnce([])
    vi.mocked(driversApi.listDrivers).mockRejectedValueOnce(new Error('Service offline'))

    render(<DriversPage />)

    expect(await screen.findByText(/Service offline/)).toBeInTheDocument()
  })

  it('validates phone number before creating a driver', async () => {
    vi.mocked(driversApi.listDriverCarriers).mockResolvedValueOnce(SAMPLE_CARRIERS)
    vi.mocked(driversApi.listDrivers).mockResolvedValueOnce(SAMPLE_DRIVERS)

    render(<DriversPage />)
    await screen.findByText('Alex Morgan')

    fireEvent.click(screen.getByRole('button', { name: '+ Add driver' }))
    fireEvent.change(screen.getByLabelText('Driver name'), { target: { value: 'Riley Chen' } })
    fireEvent.change(screen.getByLabelText('Carrier'), { target: { value: 'ca-1' } })
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save driver' }))

    expect(
      await screen.findByText('Enter a valid contact number (7–15 digits).'),
    ).toBeInTheDocument()
    expect(driversApi.createDriver).not.toHaveBeenCalled()
  })
})
