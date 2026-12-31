import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { LoadsPage } from './index'
import * as loadsApi from './loadsApi'
import type { Carrier, Customer, Load } from '../../shared/types'

vi.mock('./loadsApi')

const SAMPLE_CUSTOMERS: Customer[] = [{ id: 'c-1', name: 'Maple Retail' }]
const SAMPLE_CARRIERS: Carrier[] = [{ id: 'ca-1', name: 'Northstar Transport' }]

const SAMPLE_LOADS: Load[] = [
  {
    id: 'l-1',
    loadNumber: 'LD-1001',
    customerId: 'c-1',
    customer: 'Maple Retail',
    reference: 'PO-101',
    origin: 'Brampton, ON',
    destination: 'Montreal, QC',
    pickup: '2026-12-01T09:00',
    delivery: '2026-12-02T15:30',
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
]

function mockDropdowns() {
  vi.mocked(loadsApi.listLoadCustomers).mockResolvedValueOnce(SAMPLE_CUSTOMERS)
  vi.mocked(loadsApi.listLoadCarriers).mockResolvedValueOnce(SAMPLE_CARRIERS)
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

  it('allows saving a new load with pickup/delivery date & time and NO carrier details', async () => {
    mockDropdowns()
    vi.mocked(loadsApi.listLoads).mockResolvedValueOnce(SAMPLE_LOADS)
    vi.mocked(loadsApi.createLoad).mockResolvedValueOnce({
      ...SAMPLE_LOADS[0],
      id: 'l-2',
      loadNumber: 'LD-1002',
      carrierId: null,
      carrier: null,
      driverName: null,
      driverPhone: null,
      status: 'Available',
    })

    render(
      <MemoryRouter>
        <LoadsPage />
      </MemoryRouter>,
    )
    await screen.findByText('LD-1001')

    fireEvent.click(screen.getByRole('button', { name: '+ New load' }))

    expect(screen.getByRole('tab', { name: 'Load Details' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Carrier Details' })).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Customer'), { target: { value: 'c-1' } })
    fireEvent.change(screen.getByLabelText('Pickup address / city'), { target: { value: 'Milton, ON' } })
    fireEvent.change(screen.getByLabelText('Delivery address / city'), { target: { value: 'Ottawa, ON' } })
    fireEvent.change(screen.getByLabelText('Pickup Conf #'), { target: { value: 'PU-777' } })
    fireEvent.change(screen.getByLabelText('Delivery Conf #'), { target: { value: 'DEL-888' } })
    fireEvent.change(screen.getByLabelText('Pickup date'), { target: { value: '2026-12-02' } })
    fireEvent.change(screen.getByLabelText('Pickup time type'), { target: { value: 'By' } })
    fireEvent.change(screen.getByLabelText('Pickup time'), { target: { value: '08:30' } })
    fireEvent.change(screen.getByLabelText('Deliver date'), { target: { value: '2026-12-03' } })
    fireEvent.change(screen.getByLabelText('Deliver time type'), { target: { value: 'At' } })
    fireEvent.change(screen.getByLabelText('Deliver time'), { target: { value: '14:00' } })
    fireEvent.change(screen.getByLabelText('Commodity'), { target: { value: 'Food products' } })
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'Available' } })

    fireEvent.click(screen.getByRole('button', { name: 'Save load' }))

    expect(await screen.findByText('LD-1002')).toBeInTheDocument()
    expect(loadsApi.createLoad).toHaveBeenCalledWith(
      expect.objectContaining({
        pickup: '2026-12-02',
        pickupTimeType: 'By',
        pickupTime: '08:30',
        pickupTimezone: 'EST',
        pickupConfNumber: 'PU-777',
        delivery: '2026-12-03',
        deliveryTimeType: 'At',
        deliveryTime: '14:00',
        deliveryTimezone: 'EST',
        deliveryConfNumber: 'DEL-888',
        carrierId: null,
        driverName: null,
        driverPhone: null,
      }),
    )
  })

  it('allows entering inline driver name & contact number in the Carrier Details tab', async () => {
    mockDropdowns()
    vi.mocked(loadsApi.listLoads).mockResolvedValueOnce(SAMPLE_LOADS)
    vi.mocked(loadsApi.createLoad).mockResolvedValueOnce({
      ...SAMPLE_LOADS[0],
      id: 'l-3',
      loadNumber: 'LD-1003',
      driverName: 'Jordan Smith',
      driverPhone: '416-555-0199',
      status: 'Carrier assigned',
    })

    render(
      <MemoryRouter>
        <LoadsPage />
      </MemoryRouter>,
    )
    await screen.findByText('LD-1001')

    fireEvent.click(screen.getByRole('button', { name: '+ New load' }))
    fireEvent.change(screen.getByLabelText('Customer'), { target: { value: 'c-1' } })
    fireEvent.change(screen.getByLabelText('Pickup address / city'), { target: { value: 'Toronto, ON' } })
    fireEvent.change(screen.getByLabelText('Delivery address / city'), { target: { value: 'Montreal, QC' } })
    fireEvent.change(screen.getByLabelText('Pickup date'), { target: { value: '2026-12-02' } })
    fireEvent.change(screen.getByLabelText('Deliver date'), { target: { value: '2026-12-03' } })
    fireEvent.change(screen.getByLabelText('Commodity'), { target: { value: 'Parts' } })
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'Carrier assigned' } })

    fireEvent.click(screen.getByRole('tab', { name: 'Carrier Details' }))
    fireEvent.change(screen.getByLabelText('Carrier'), { target: { value: 'ca-1' } })
    fireEvent.change(screen.getByLabelText('Driver name'), { target: { value: 'Jordan Smith' } })
    fireEvent.change(screen.getByLabelText('Driver contact number'), { target: { value: '416-555-0199' } })

    fireEvent.click(screen.getByRole('button', { name: 'Save load' }))

    await waitFor(() => {
      expect(loadsApi.createLoad).toHaveBeenCalledWith(
        expect.objectContaining({
          carrierId: 'ca-1',
          driverName: 'Jordan Smith',
          driverPhone: '416-555-0199',
        }),
      )
    })
  })

  it('assigns a carrier with inline driver name and phone from the table action', async () => {
    mockDropdowns()
    const unassigned: Load = {
      ...SAMPLE_LOADS[0],
      id: 'l-2',
      loadNumber: 'LD-1002',
      carrierId: null,
      carrier: null,
      driverName: null,
      driverPhone: null,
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
      driverName: 'Alex Morgan',
      driverPhone: '416-555-0103',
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
    fireEvent.change(screen.getByLabelText('Driver name'), { target: { value: 'Alex Morgan' } })
    fireEvent.change(screen.getByLabelText('Driver contact number'), { target: { value: '416-555-0103' } })
    fireEvent.change(screen.getByLabelText('Carrier rate (CAD)'), { target: { value: '1400' } })
    fireEvent.change(screen.getByLabelText('Additional direct costs (CAD)'), { target: { value: '50' } })

    const submitButtons = screen.getAllByRole('button', { name: 'Assign carrier' })
    fireEvent.click(submitButtons[submitButtons.length - 1])

    await waitFor(() => {
      expect(loadsApi.assignCarrier).toHaveBeenCalledWith('l-2', {
        carrierId: 'ca-1',
        driverName: 'Alex Morgan',
        driverPhone: '416-555-0103',
        cost: 1400,
        extra: 50,
      })
    })
    expect(await screen.findByText('Northstar Transport')).toBeInTheDocument()
  })

  it('allows selecting multiple statuses to filter loads', async () => {
    mockDropdowns()
    vi.mocked(loadsApi.listLoads).mockResolvedValue(SAMPLE_LOADS)

    render(
      <MemoryRouter>
        <LoadsPage />
      </MemoryRouter>,
    )
    await screen.findByText('LD-1001')

    fireEvent.click(screen.getByRole('button', { name: 'Available' }))
    fireEvent.click(screen.getByRole('button', { name: 'In transit' }))

    await waitFor(() => {
      expect(loadsApi.listLoads).toHaveBeenLastCalledWith('', ['Available', 'In transit'])
    })
  })
})
