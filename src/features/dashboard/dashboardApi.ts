import { apiGet, apiPost, apiPut } from '../../shared/api'
import type { Carrier, Customer, Driver, EquipmentType, Load, LoadStatus } from '../../shared/types'

export interface DashboardLoadPayload {
  customerId: string
  reference: string | null
  origin: string
  destination: string
  pickup: string
  delivery: string
  equipment: EquipmentType
  commodity: string
  weight: number
  carrierId: string | null
  driverId: string | null
  status: LoadStatus
  revenue: number
  cost: number
  extra: number
  pod: boolean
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

export function listDashboardDrivers() {
  return apiGet<Driver[]>('/api/drivers')
}

export function createDashboardLoad(payload: DashboardLoadPayload) {
  return apiPost<Load>('/api/loads', payload)
}

export function updateDashboardLoad(id: string, payload: DashboardLoadPayload) {
  return apiPut<Load>(`/api/loads/${encodeURIComponent(id)}`, payload)
}
