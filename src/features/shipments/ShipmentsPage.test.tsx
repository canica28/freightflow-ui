import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ShipmentsPage } from './index'
import * as shipmentsApi from './shipmentsApi'
import type { Shipment } from '../../shared/types'

vi.mock('./shipmentsApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./shipmentsApi')>()
  return {
    ...actual,
    listShipments: vi.fn(),
    listShipmentEvents: vi.fn(),
    updateShipmentStatus: vi.fn(),
  }
})

const SAMPLE_SHIPMENTS: Shipment[] = [
  {
    id: 's-1',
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

describe('ShipmentsPage', () => {
  it('loads and displays assigned shipments with View PDF and quick advance actions', async () => {
    vi.mocked(shipmentsApi.listShipments).mockResolvedValueOnce(SAMPLE_SHIPMENTS)

    render(<ShipmentsPage />)

    expect(await screen.findByText('LD-1001')).toBeInTheDocument()
    expect(screen.getByText('Northstar Transport')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'View PDF' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mark Delivered' })).toBeInTheDocument()
  })

  it('opens the downloadable shipment PDF in a new tab when View PDF is clicked', async () => {
    vi.mocked(shipmentsApi.listShipments).mockResolvedValueOnce(SAMPLE_SHIPMENTS)
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)

    render(<ShipmentsPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'View PDF' }))

    expect(openSpy).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/shipments\/s-1\/pdf$/),
      '_blank',
      'noopener,noreferrer',
    )
    openSpy.mockRestore()
  })

  it('prevents recording POD when shipment is not Delivered', async () => {
    vi.mocked(shipmentsApi.listShipments).mockResolvedValueOnce(SAMPLE_SHIPMENTS)
    vi.mocked(shipmentsApi.listShipmentEvents).mockResolvedValueOnce([])

    render(<ShipmentsPage />)
    fireEvent.click(await screen.findByText('LD-1001'))

    fireEvent.click(screen.getByLabelText('POD received'))
    fireEvent.click(screen.getByRole('button', { name: 'Update status' }))

    expect(
      await screen.findByText('POD can be recorded for delivered loads only.'),
    ).toBeInTheDocument()
    expect(shipmentsApi.updateShipmentStatus).not.toHaveBeenCalled()
  })

  it('shows status history and updates status with checkpoint location and POD', async () => {
    vi.mocked(shipmentsApi.listShipments).mockResolvedValueOnce(SAMPLE_SHIPMENTS)
    vi.mocked(shipmentsApi.listShipmentEvents).mockResolvedValueOnce([
      {
        id: 'ev-1',
        loadId: 's-1',
        fromStatus: 'Picked up',
        toStatus: 'In transit',
        location: 'Kingston, ON',
        note: 'On schedule',
        occurredAt: '2026-12-01T15:00:00Z',
      },
    ])
    vi.mocked(shipmentsApi.updateShipmentStatus).mockResolvedValueOnce({
      ...SAMPLE_SHIPMENTS[0],
      status: 'Delivered',
      pod: true,
    })

    render(<ShipmentsPage />)
    fireEvent.click(await screen.findByText('LD-1001'))

    expect(await screen.findByText('Kingston, ON')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'Delivered' } })
    fireEvent.click(screen.getByLabelText('POD received'))
    fireEvent.change(screen.getByLabelText('Checkpoint location'), {
      target: { value: 'Montreal, QC' },
    })
    fireEvent.change(screen.getByLabelText('Tracking note'), {
      target: { value: 'Signed at dock' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Update status' }))

    expect(await screen.findByText('Received')).toBeInTheDocument()
    expect(shipmentsApi.updateShipmentStatus).toHaveBeenCalledWith('s-1', {
      status: 'Delivered',
      pod: true,
      location: 'Montreal, QC',
      note: 'Signed at dock',
    })
  })
})
