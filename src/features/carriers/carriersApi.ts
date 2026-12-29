import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from '../../shared/api'
import type { Carrier, EquipmentType, Load } from '../../shared/types'

export interface CarrierPayload {
  name: string
  contact: string
  email: string
  phone: string
  equipment: EquipmentType
  expiry: string | null
  active: boolean
}

export function listCarriers(query?: string) {
  const trimmed = query?.trim()
  const path = trimmed
    ? `/api/carriers?q=${encodeURIComponent(trimmed)}`
    : '/api/carriers'
  return apiGet<Carrier[]>(path)
}

export function createCarrier(payload: CarrierPayload) {
  return apiPost<Carrier>('/api/carriers', payload)
}

export function updateCarrier(id: string, payload: CarrierPayload) {
  return apiPut<Carrier>(`/api/carriers/${encodeURIComponent(id)}`, payload)
}

export function deleteCarrier(id: string) {
  return apiDelete(`/api/carriers/${encodeURIComponent(id)}`)
}

export function getCarrier(id: string) {
  return apiGet<Carrier>(`/api/carriers/${encodeURIComponent(id)}`)
}

export interface CarrierCompliancePayload {
  dotNumber?: string | null
  mcNumber?: string | null
  reviewStatus: string
  safetyRating: string
  overallRisk: string
  authorityRisk: string
  insuranceRisk: string
  safetyRisk: string
  operationRisk: string
  companyRisk: string
  monitorCarrier: boolean
  reviewComments?: string | null
}

export function updateCarrierCompliance(id: string, payload: CarrierCompliancePayload) {
  return apiPatch<Carrier>(`/api/carriers/${encodeURIComponent(id)}/compliance`, payload)
}

export function matchTruckToLoads(
  carrierId: string,
  params: {
    equipment?: string
    origin?: string
    destination?: string
    fromDate?: string
    toDate?: string
  },
) {
  const qs = new URLSearchParams()
  if (params.equipment) qs.set('equipment', params.equipment)
  if (params.origin?.trim()) qs.set('origin', params.origin.trim())
  if (params.destination?.trim()) qs.set('destination', params.destination.trim())
  if (params.fromDate) qs.set('fromDate', params.fromDate)
  if (params.toDate) qs.set('toDate', params.toDate)
  const query = qs.toString()
  return apiGet<Load[]>(
    `/api/carriers/${encodeURIComponent(carrierId)}/truck-load-match${query ? `?${query}` : ''}`,
  )
}

export function assignCarrierToMatchedLoad(loadId: string, carrierId: string) {
  return apiPost<Load>(`/api/loads/${encodeURIComponent(loadId)}/assign-carrier`, {
    carrierId,
  })
}
