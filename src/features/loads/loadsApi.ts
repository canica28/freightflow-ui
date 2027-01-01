import {
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
  apiPut,
  buildApiUrl,
  getAuthToken,
} from '../../shared/api'
import type {
  Carrier,
  CarrierQuote,
  Customer,
  CustomerQuote,
  Employee,
  EquipmentType,
  Load,
  LoadStatus,
} from '../../shared/types'

export interface LoadPayload {
  customerId: string
  reference: string | null
  origin: string
  destination: string
  pickup: string | null
  pickupTimeType: string
  pickupTime: string | null
  pickupTimeTo: string | null
  pickupTimezone: string
  delivery: string | null
  deliveryTimeType: string
  deliveryTime: string | null
  deliveryTimeTo: string | null
  deliveryTimezone: string
  pickupConfNumber: string | null
  deliveryConfNumber: string | null
  equipment: EquipmentType
  commodity: string
  weight: number
  skids?: number | null
  carrierId: string | null
  driverName: string | null
  driverPhone: string | null
  status: LoadStatus
  revenue: number
  cost: number
  extra: number
  pod: boolean
  specialInstructions?: string | null
  postingDescription?: string | null
  freightMode?: string | null
  trailerSize?: string | null
  serviceLevel?: string | null
  temperature?: number | null
  tempUnit?: string | null
  reeferType?: string | null
}

export interface LoadDocumentSummary {
  id: string
  loadId: string
  documentType: 'POD' | 'BOL' | 'RATE_CONFIRM' | 'INVOICE' | 'OTHER'
  fileName: string
  contentType: string
  fileSize: number
  uploadedAt: string
}

export interface LoadStatusEvent {
  id: string
  loadId: string
  fromStatus: LoadStatus | null
  toStatus: LoadStatus
  location: string | null
  note: string | null
  occurredAt: string
}

export function listLoads(query?: string, statuses?: LoadStatus[], createdById?: string) {
  const params = new URLSearchParams()
  if (query?.trim()) params.set('q', query.trim())
  if (statuses && statuses.length > 0) {
    for (const s of statuses) {
      params.append('status', s)
    }
  }
  if (createdById) params.set('createdById', createdById)
  const qs = params.toString()
  return apiGet<Load[]>(qs ? `/api/loads?${qs}` : '/api/loads')
}

export function listLoadOwners() {
  return apiGet<Employee[]>('/api/employees')
}

export function getLoad(id: string) {
  return apiGet<Load>(`/api/loads/${encodeURIComponent(id)}`)
}

export function createLoad(payload: LoadPayload) {
  return apiPost<Load>('/api/loads', payload)
}

export function updateLoad(id: string, payload: LoadPayload) {
  return apiPut<Load>(`/api/loads/${encodeURIComponent(id)}`, payload)
}

export function cloneLoad(id: string) {
  return apiPost<Load>(`/api/loads/${encodeURIComponent(id)}/clone`, {})
}

export function deleteLoad(id: string) {
  return apiDelete(`/api/loads/${encodeURIComponent(id)}`)
}

export interface AssignCarrierPayload {
  carrierId: string
  driverName: string | null
  driverPhone: string | null
  cost: number
  extra: number
}

export function assignCarrier(id: string, payload: AssignCarrierPayload) {
  return apiPost<Load>(`/api/loads/${encodeURIComponent(id)}/assign-carrier`, payload)
}

export function unassignCarrier(id: string) {
  return apiDelete(`/api/loads/${encodeURIComponent(id)}/assign-carrier`)
}

export function updateLoadStatus(
  id: string,
  payload: { status: LoadStatus; pod?: boolean; location?: string | null; note?: string | null },
) {
  return apiPatch<Load>(`/api/shipments/${encodeURIComponent(id)}/status`, payload)
}

export function listLoadEvents(id: string) {
  return apiGet<LoadStatusEvent[]>(`/api/shipments/${encodeURIComponent(id)}/events`)
}

export function listLoadDocuments(loadId: string) {
  return apiGet<LoadDocumentSummary[]>(`/api/loads/${encodeURIComponent(loadId)}/documents`)
}

export async function uploadLoadDocument(
  loadId: string,
  documentType: LoadDocumentSummary['documentType'],
  file: File,
): Promise<LoadDocumentSummary> {
  const formData = new FormData()
  formData.append('documentType', documentType)
  formData.append('file', file)
  const token = getAuthToken()
  const res = await fetch(buildApiUrl(`/api/loads/${encodeURIComponent(loadId)}/documents`), {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: formData,
  })
  if (!res.ok) {
    throw new Error(`Upload failed (${res.status})`)
  }
  return (await res.json()) as LoadDocumentSummary
}

export function getLoadDocumentUrl(loadId: string, docId: string) {
  return buildApiUrl(
    `/api/loads/${encodeURIComponent(loadId)}/documents/${encodeURIComponent(docId)}`,
    true,
  )
}

export function deleteLoadDocument(loadId: string, docId: string) {
  return apiDelete(
    `/api/loads/${encodeURIComponent(loadId)}/documents/${encodeURIComponent(docId)}`,
  )
}

export function getRateConfirmPdfUrl(id: string) {
  return buildApiUrl(`/api/shipments/${encodeURIComponent(id)}/pdf`, true)
}

export function getBolPdfUrl(id: string) {
  return buildApiUrl(`/api/shipments/${encodeURIComponent(id)}/bol-pdf`, true)
}

export function listLoadCustomers() {
  return apiGet<Customer[]>('/api/customers')
}

export function listLoadCarriers() {
  return apiGet<Carrier[]>('/api/carriers')
}

export function listLoadCustomerQuotes(loadId: string) {
  return apiGet<CustomerQuote[]>(`/api/customer-quotes?loadId=${encodeURIComponent(loadId)}`)
}

export function listLoadCarrierQuotes(loadId: string) {
  return apiGet<CarrierQuote[]>(`/api/carrier-quotes?loadId=${encodeURIComponent(loadId)}`)
}

export function acceptLoadCustomerQuote(quoteId: string) {
  return apiPatch<CustomerQuote>(`/api/customer-quotes/${encodeURIComponent(quoteId)}/accept`, {})
}

export function tenderLoadCarrierQuote(quoteId: string) {
  return apiPost<CarrierQuote>(`/api/carrier-quotes/${encodeURIComponent(quoteId)}/tender`, {})
}
