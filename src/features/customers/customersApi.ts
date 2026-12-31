import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from '../../shared/api'
import type { Customer, Load } from '../../shared/types'

export interface CustomerPayload {
  name: string
  contact: string
  phone: string
  email: string
  city: string
  terms: string
}

export function listCustomers(query?: string) {
  const trimmed = query?.trim()
  const path = trimmed
    ? `/api/customers?q=${encodeURIComponent(trimmed)}`
    : '/api/customers'
  return apiGet<Customer[]>(path)
}

export function getCustomer(id: string) {
  return apiGet<Customer>(`/api/customers/${encodeURIComponent(id)}`)
}

export function createCustomer(payload: CustomerPayload) {
  return apiPost<Customer>('/api/customers', payload)
}

export function updateCustomer(id: string, payload: CustomerPayload) {
  return apiPut<Customer>(`/api/customers/${encodeURIComponent(id)}`, payload)
}

export function deleteCustomer(id: string) {
  return apiDelete(`/api/customers/${encodeURIComponent(id)}`)
}

export interface ModeRevenuePoint {
  mode: string
  loadCount: number
  revenue: number
}

export interface CustomerAnalytics {
  customer: Customer
  totalLoads: number
  deliveredLoads: number
  activeLoads: number
  unassignedLoads: number
  podReceivedLoads: number
  totalBookedRevenue: number
  openBillingBalance: number
  creditLimitAvailable: number
  revenueByMode: ModeRevenuePoint[]
  loads: Load[]
}

export interface CustomerProfilePayload {
  website?: string | null
  accountSite?: string | null
  creditReviewStatus: string
  creditLimit: number
  internalNotes?: string | null
  shippingHours?: string | null
  receivingHours?: string | null
  pickupAppointmentRequired: boolean
  deliveryAppointmentRequired: boolean
}

export function getCustomerAnalytics(id: string) {
  return apiGet<CustomerAnalytics>(`/api/customers/${encodeURIComponent(id)}/analytics`)
}

export function updateCustomerProfile(id: string, payload: CustomerProfilePayload) {
  return apiPatch<Customer>(`/api/customers/${encodeURIComponent(id)}/profile`, payload)
}
