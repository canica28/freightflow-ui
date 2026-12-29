import { MemoryRouter } from 'react-router-dom'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { LoadsPage } from './index'
import * as loadsApi from './loadsApi'
import type { Carrier, Customer, Driver, Load } from '../../shared/types'

vi.mock('./loadsApi')

const SAMPLE_CUSTOMERS: Customer[] = [{ id: 'c-1', name: 'Maple Retail' }]
const SAMPLE_CARRIERS: Carrier[] = [{ id: 'ca-1', name: 'Northstar Transport' }]
const SAMPLE_DRIVERS: Driver[] = [
  { id: 'd-1', name: 'Alex Morgan', carrierId: 'ca-1', carrier: 'Northstar Transport' },
]

const SAMPLE_LOADS: Load[] = [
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
    driverId: 'd-1',
    driver: 'Alex Morgan',
    status: 'In transit',
    revenue: 2500,
    cost: 2100,
    extra: 50,
    pod: false,
  },
]

function mockDropdowns() {
  vi.mocked(loadsApi.listLoadCustomers).mockResolvedValueOnce(SAMPLE_CUSTOMERS)
  vi.mocked(loadsApi.listLoadCarriers).mockResolvedValueOnce(SAMPLE_CARRIERS)
  vi.mocked(loadsApi.listLoadDrivers).mockResolvedValueOnce(SAMPLE_DRIVERS)
}

describe('LoadsPage', () => {
  it('loads and displays freight orders in the table', async () => {
    mockDropdowns()
    vi.mocked(loadsApi.listLoads).mockResolvedValueOnce(SAMPLE_LOADS)

    render(
      <MemoryRouter>
        <LoadsPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('LD-1001')).toBeInTheDocument()
    expect(screen.getByText('Maple Retail')).toBeInTheDocument()
    expect(screen.getByText('Northstar Transport')).toBeInTheDocument()
    expect(screen.getByText('1 record')).toBeInTheDocument()
  })

  it('validates carrier requirement for In transit status before calling API', async () => {
    mockDropdowns()
    vi.mocked(loadsApi.listLoads).mockResolvedValueOnce(SAMPLE_LOADS)

    render(
      <MemoryRouter>
        <LoadsPage />
      </MemoryRouter>,
    )
    await screen.findByText('LD-1001')

    fireEvent.click(screen.getByRole('button', { name: '+ New load' }))

    fireEvent.change(screen.getByLabelText('Customer'), { target: { value: 'c-1' } })
    fireEvent.change(screen.getByLabelText('Pickup address / city'), { target: { value: 'Toronto, ON' } })
    fireEvent.change(screen.getByLabelText('Delivery address / city'), { target: { value: 'Ottawa, ON' } })
    fireEvent.change(screen.getByLabelText('Pickup date'), { target: { value: '2026-12-01' } })
    fireEvent.change(screen.getByLabelText('Delivery date'), { target: { value: '2026-12-02' } })
    fireEvent.change(screen.getByLabelText('Commodity'), { target: { value: 'Freight' } })
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'In transit' } })

    fireEvent.click(screen.getByRole('button', { name: 'Save load' }))

    expect(
      await screen.findByText('Assign a carrier before selecting this status.'),
    ).toBeInTheDocument()
    expect(loadsApi.createLoad).not.toHaveBeenCalled()
  })

  it('creates a new unassigned Available load', async () => {
    mockDropdowns()
    vi.mocked(loadsApi.listLoads).mockResolvedValueOnce(SAMPLE_LOADS)
    vi.mocked(loadsApi.createLoad).mockResolvedValueOnce({
      ...SAMPLE_LOADS[0],
      id: 'l-2',
      loadNumber: 'LD-1002',
      carrierId: null,
      carrier: null,
      driverId: null,
      driver: null,
      status: 'Available',
    })

    render(
      <MemoryRouter>
        <LoadsPage />
      </MemoryRouter>,
    )
    await screen.findByText('LD-1001')

    fireEvent.click(screen.getByRole('button', { name: '+ New load' }))

    fireEvent.change(screen.getByLabelText('Customer'), { target: { value: 'c-1' } })
    fireEvent.change(screen.getByLabelText('Pickup address / city'), { target: { value: 'Milton, ON' } })
    fireEvent.change(screen.getByLabelText('Delivery address / city'), { target: { value: 'Ottawa, ON' } })
    fireEvent.change(screen.getByLabelText('Pickup date'), { target: { value: '2026-12-02' } })
    fireEvent.change(screen.getByLabelText('Delivery date'), { target: { value: '2026-12-03' } })
    fireEvent.change(screen.getByLabelText('Commodity'), { target: { value: 'Food products' } })
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'Available' } })

    fireEvent.click(screen.getByRole('button', { name: 'Save load' }))

    expect(await screen.findByText('LD-1002')).toBeInTheDocument()
    expect(loadsApi.createLoad).toHaveBeenCalledTimes(1)
  })

  it('deletes an existing load via two-step confirmation', async () => {
    mockDropdowns()
    vi.mocked(loadsApi.listLoads).mockResolvedValueOnce(SAMPLE_LOADS)
    vi.mocked(loadsApi.deleteLoad).mockResolvedValueOnce(undefined)

    render(
      <MemoryRouter>
        <LoadsPage />
      </MemoryRouter>,
    )
    fireEvent.click(await screen.findByText('Maple Retail'))

    fireEvent.click(screen.getByRole('button', { name: 'Delete load' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirm delete' }))

    await waitFor(() => {
      expect(loadsApi.deleteLoad).toHaveBeenCalledWith('l-1')
    })
    expect(screen.queryByText('LD-1001')).not.toBeInTheDocument()
  })

  it('assigns a carrier to an unassigned load from the table action', async () => {
    mockDropdowns()
    const unassigned: Load = {
      ...SAMPLE_LOADS[0],
      id: 'l-2',
      loadNumber: 'LD-1002',
      carrierId: null,
      carrier: null,
      driverId: null,
      driver: null,
      status: 'Available',
      revenue: 1800,
      cost: 0,
      extra: 0,
    }
    vi.mocked(loadsApi.listLoads).mockResolvedValueOnce([unassigned])
    vi.mocked(loadsApi.assignCarrier).mockResolvedValueOnce({
      ...unassigned,
      carrierId: 'ca-1',
      carrier: 'Northstar Transport',
      driverId: 'd-1',
      driver: 'Alex Morgan',
      status: 'Carrier assigned',
      cost: 1400,
      extra: 50,
    })

    render(
      <MemoryRouter>
        <LoadsPage />
      </MemoryRouter>,
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Assign carrier' }))

    fireEvent.change(screen.getByLabelText('Carrier'), { target: { value: 'ca-1' } })
    fireEvent.change(screen.getByLabelText('Driver'), { target: { value: 'd-1' } })
    fireEvent.change(screen.getByLabelText('Carrier rate (CAD)'), { target: { value: '1400' } })
    fireEvent.change(screen.getByLabelText('Additional direct costs (CAD)'), { target: { value: '50' } })

    const submitButtons = screen.getAllByRole('button', { name: 'Assign carrier' })
    fireEvent.click(submitButtons[submitButtons.length - 1])

    await waitFor(() => {
      expect(loadsApi.assignCarrier).toHaveBeenCalledWith('l-2', {
        carrierId: 'ca-1',
        driverId: 'd-1',
        cost: 1400,
        extra: 50,
      })
    })
    expect(await screen.findByText('Northstar Transport')).toBeInTheDocument()
  })
})
