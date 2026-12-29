import { apiDelete, apiGet, apiPatch, apiPost } from '../../shared/api'
import type { Carrier, CarrierQuote, CustomerQuote, Load } from '../../shared/types'

export interface CreateCustomerQuotePayload {
  loadId: string
  pricingType: string
  quoteDate?: string
  totalAmount: number
  currency?: string
  contactName?: string
  notes?: string
}

export interface CreateCarrierQuotePayload {
  loadId: string
  carrierId: string
  carrierTotal: number
  currency?: string
  estimatedTransitDays?: number | null
  networkType?: string
  notes?: string
}

export function listCustomerQuotes(loadId?: string) {
  const path = loadId
    ? `/api/customer-quotes?loadId=${encodeURIComponent(loadId)}`
    : '/api/customer-quotes'
  return apiGet<CustomerQuote[]>(path)
}

export function createCustomerQuote(payload: CreateCustomerQuotePayload) {
  return apiPost<CustomerQuote>('/api/customer-quotes', payload)
}

export function acceptCustomerQuote(id: string) {
  return apiPatch<CustomerQuote>(`/api/customer-quotes/${encodeURIComponent(id)}/accept`, {})
}

export function declineCustomerQuote(id: string) {
  return apiPatch<CustomerQuote>(`/api/customer-quotes/${encodeURIComponent(id)}/decline`, {})
}

export function deleteCustomerQuote(id: string) {
  return apiDelete(`/api/customer-quotes/${encodeURIComponent(id)}`)
}

export function listCarrierQuotes(loadId?: string) {
  const path = loadId
    ? `/api/carrier-quotes?loadId=${encodeURIComponent(loadId)}`
    : '/api/carrier-quotes'
  return apiGet<CarrierQuote[]>(path)
}

export function createCarrierQuote(payload: CreateCarrierQuotePayload) {
  return apiPost<CarrierQuote>('/api/carrier-quotes', payload)
}

export function tenderCarrierQuote(id: string) {
  return apiPost<CarrierQuote>(`/api/carrier-quotes/${encodeURIComponent(id)}/tender`, {})
}

export function deleteCarrierQuote(id: string) {
  return apiDelete(`/api/carrier-quotes/${encodeURIComponent(id)}`)
}

export function listQuoteLoads() {
  return apiGet<Load[]>('/api/loads')
}

export function listQuoteCarriers() {
  return apiGet<Carrier[]>('/api/carriers?activeOnly=true')
}
