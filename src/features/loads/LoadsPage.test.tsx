import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { LoadsPage } from './index'
import { LoadFormPage } from './LoadFormPage'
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
    pickup: '2026-12-01',
    delivery: '2026-12-02',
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

describe('LoadsPage & LoadFormPage', () => {
  it('loads and displays freight orders and supports multi-status filtering', async () => {
    vi.mocked(loadsApi.listLoadCarriers).mockResolvedValueOnce(SAMPLE_CARRIERS)
    vi.mocked(loadsApi.listLoads).mockResolvedValue(SAMPLE_LOADS)

    render(
      <MemoryRouter>
        <LoadsPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('LD-1001')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Available' }))
    fireEvent.click(screen.getByRole('button', { name: 'In transit' }))

    await waitFor(() => {
      expect(loadsApi.listLoads).toHaveBeenLastCalledWith('', ['Available', 'In transit'], undefined)
    })
  })

  it('creates a new load on LoadFormPage without carrier details', async () => {
    vi.mocked(loadsApi.listLoadCustomers).mockResolvedValueOnce(SAMPLE_CUSTOMERS)
    vi.mocked(loadsApi.listLoadCarriers).mockResolvedValueOnce(SAMPLE_CARRIERS)
    vi.mocked(loadsApi.createLoad).mockResolvedValueOnce({
      ...SAMPLE_LOADS[0],
      id: 'l-2',
      loadNumber: 'LD-1002',
    })

    render(
      <MemoryRouter initialEntries={['/loads/new']}>
        <Routes>
          <Route path="/loads/new" element={<LoadFormPage />} />
          <Route path="/loads/:id/edit" element={<LoadFormPage />} />
          <Route path="/loads/:id" element={<div>Load Detail</div>} />
        </Routes>
      </MemoryRouter>,
    )

    await screen.findByRole('heading', { name: 'New Load' })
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
    fireEvent.change(screen.getByLabelText('Number of skids'), { target: { value: '6' } })
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'Available' } })

    fireEvent.click(screen.getByRole('button', { name: 'Save & Continue to Carrier Details' }))

    expect(
      await screen.findByText(/Load LD-1002 saved\. Add carrier details below or click Cancel\./),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Carrier')).toBeInTheDocument()
    expect(loadsApi.createLoad).toHaveBeenCalledWith(
      expect.objectContaining({
        pickup: '2026-12-02',
        pickupTimeType: 'By',
        pickupTime: '08:30',
        pickupTimezone: 'EST',
        pickupConfNumber: 'PU-777',
        delivery: '2026-12-03',
        deliveryConfNumber: 'DEL-888',
        skids: 6,
        carrierId: null,
      }),
    )

    // User can finish without adding carrier details
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(await screen.findByText('Load Detail')).toBeInTheDocument()
  })

  it('assigns a carrier from the table action on LoadsPage', async () => {
    vi.mocked(loadsApi.listLoadCarriers).mockResolvedValueOnce(SAMPLE_CARRIERS)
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
  })
})
