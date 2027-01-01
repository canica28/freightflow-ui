import {
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
  apiPut,
  buildApiUrl,
  getAuthToken,
} from '../../shared/api'
import type { Carrier, CarrierInsurance, Load } from '../../shared/types'

export interface CarrierPayload {
  name: string
  contact: string
  email: string
  phone: string
  equipment?: string | null
  expiry: string | null
  active: boolean
  dotNumber?: string | null
  mcNumber?: string | null
  safetyRating?: string | null
  insurance?: CarrierInsurance | null
}

export interface FmcsaCarrierInfo {
  mcNumber: string
  dotNumber?: string | null
  legalName?: string | null
  dbaName?: string | null
  phone?: string | null
  address?: string | null
  allowedToOperate: boolean
  operatingStatus: string
  authorityStatus: string
  safetyRating: string
  bipdInsuranceOnFile?: string | null
  totalPowerUnits?: number | null
  totalDrivers?: number | null
}

export function lookupCarrierByMc(mcNumber: string) {
  return apiGet<FmcsaCarrierInfo>(
    `/api/carriers/fmcsa-lookup?mcNumber=${encodeURIComponent(mcNumber.trim())}`,
  )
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

export function listCarrierLoads(id: string) {
  return apiGet<Load[]>(`/api/carriers/${encodeURIComponent(id)}/loads`)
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
  insurance?: CarrierInsurance | null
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

export interface CarrierAttachment {
  id: string
  carrierId: string
  attachmentType: string
  fileName: string
  contentType: string
  fileSize: number
  uploadedBy: string
  uploadedAt: string
}

export function listCarrierAttachments(carrierId: string) {
  return apiGet<CarrierAttachment[]>(
    `/api/carriers/${encodeURIComponent(carrierId)}/attachments`,
  )
}

export async function uploadCarrierAttachment(
  carrierId: string,
  attachmentType: string,
  file: File,
): Promise<CarrierAttachment> {
  const formData = new FormData()
  formData.append('attachmentType', attachmentType)
  formData.append('file', file)
  const token = getAuthToken()
  const res = await fetch(
    buildApiUrl(`/api/carriers/${encodeURIComponent(carrierId)}/attachments`),
    {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: formData,
    },
  )
  if (!res.ok) {
    throw new Error(`Upload failed (${res.status})`)
  }
  return (await res.json()) as CarrierAttachment
}

export function getCarrierAttachmentUrl(carrierId: string, attachmentId: string) {
  return buildApiUrl(
    `/api/carriers/${encodeURIComponent(carrierId)}/attachments/${encodeURIComponent(attachmentId)}`,
    true,
  )
}

export function deleteCarrierAttachment(carrierId: string, attachmentId: string) {
  return apiDelete(
    `/api/carriers/${encodeURIComponent(carrierId)}/attachments/${encodeURIComponent(attachmentId)}`,
  )
}
