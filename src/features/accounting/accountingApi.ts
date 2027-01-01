import { apiDelete, apiGet, apiPatch, apiPost, apiPut, buildApiUrl } from '../../shared/api'
import type { Billing, Load, Payable } from '../../shared/types'

export interface LoadDocRef {
  id: string
  loadId: string
  documentType: string
  fileName: string
  fileSize: number
  uploadedAt: string
}

export function listBillings() {
  return apiGet<Billing[]>('/api/billings')
}

export function createBilling(payload: {
  loadId: string
  billingType?: string
  billingDate?: string
  dueDate?: string
  totalAmount?: number
  notes?: string
}) {
  return apiPost<Billing>('/api/billings', payload)
}

export function updateBillingStatus(id: string, status: string) {
  return apiPatch<Billing>(`/api/billings/${encodeURIComponent(id)}/status`, { status })
}

export function deleteBilling(id: string) {
  return apiDelete(`/api/billings/${encodeURIComponent(id)}`)
}

export function listPayables() {
  return apiGet<Payable[]>('/api/payables')
}

export function createPayable(payload: {
  loadId: string
  vendorInvoiceNumber?: string
  vendorInvoiceDate?: string
  paymentTerms?: string
  settlementTotal?: number
  varianceReason?: string
  varianceDescription?: string
}) {
  return apiPost<Payable>('/api/payables', payload)
}

export function updatePayable(
  id: string,
  payload: {
    settlementStatus: string
    vendorInvoiceNumber?: string | null
    vendorInvoiceDate?: string | null
    paymentTerms?: string | null
    settlementTotal: number
    varianceReason?: string | null
    varianceDescription?: string | null
  },
) {
  return apiPut<Payable>(`/api/payables/${encodeURIComponent(id)}`, payload)
}

export function deletePayable(id: string) {
  return apiDelete(`/api/payables/${encodeURIComponent(id)}`)
}

export function listAccountingLoads() {
  return apiGet<Load[]>('/api/loads')
}

export function listPayableLoadDocuments(loadId: string) {
  return apiGet<LoadDocRef[]>(`/api/loads/${encodeURIComponent(loadId)}/documents`)
}

export function getPayableDocumentUrl(loadId: string, docId: string) {
  return buildApiUrl(
    `/api/loads/${encodeURIComponent(loadId)}/documents/${encodeURIComponent(docId)}`,
    true,
  )
}

export function getPayableRateConfirmUrl(loadId: string) {
  return buildApiUrl(`/api/shipments/${encodeURIComponent(loadId)}/pdf`, true)
}
