import { apiGet, apiPost, apiPut } from '../../shared/api'
import type { Carrier, Customer, EquipmentType, Load, LoadStatus } from '../../shared/types'

export interface DashboardLoadPayload {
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
  carrierId: string | null
  driverName: string | null
  driverPhone: string | null
  status: LoadStatus
  revenue: number
  cost: number
  extra: number
  pod: boolean
  specialInstructions?: string | null
}

export function listDashboardLoads() {
  return apiGet<Load[]>('/api/loads')
}

export function listDashboardCustomers() {
  return apiGet<Customer[]>('/api/customers')
}

export function listDashboardCarriers() {
  return apiGet<Carrier[]>('/api/carriers')
}

export function createDashboardLoad(payload: DashboardLoadPayload) {
  return apiPost<Load>('/api/loads', payload)
}

export function updateDashboardLoad(id: string, payload: DashboardLoadPayload) {
  return apiPut<Load>(`/api/loads/${encodeURIComponent(id)}`, payload)
}
