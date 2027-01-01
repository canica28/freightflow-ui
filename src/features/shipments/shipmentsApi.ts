import { apiGet, apiPatch, buildApiUrl } from '../../shared/api'
import type { LoadStatus, Shipment } from '../../shared/types'

export interface ShipmentStatusPayload {
  status: LoadStatus
  pod: boolean
  location?: string | null
  note?: string | null
}

export interface ShipmentStatusEvent {
  id: string
  loadId: string
  fromStatus: LoadStatus | null
  toStatus: LoadStatus
  location: string | null
  note: string | null
  occurredAt: string
}

export function listShipments(query?: string, status?: string) {
  const params = new URLSearchParams()
  if (query?.trim()) params.set('q', query.trim())
  if (status && status !== 'All statuses') params.set('status', status)
  const qs = params.toString()
  return apiGet<Shipment[]>(qs ? `/api/shipments?${qs}` : '/api/shipments')
}

export function listShipmentEvents(id: string) {
  return apiGet<ShipmentStatusEvent[]>(
    `/api/shipments/${encodeURIComponent(id)}/events`,
  )
}

export function updateShipmentStatus(id: string, payload: ShipmentStatusPayload) {
  return apiPatch<Shipment>(
    `/api/shipments/${encodeURIComponent(id)}/status`,
    payload,
  )
}

export function getShipmentPdfUrl(id: string) {
  return buildApiUrl(`/api/shipments/${encodeURIComponent(id)}/pdf`, true)
}
