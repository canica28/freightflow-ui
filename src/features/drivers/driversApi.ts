import { apiDelete, apiGet, apiPost, apiPut } from '../../shared/api'
import type { Carrier, Driver } from '../../shared/types'

export interface DriverPayload {
  name: string
  carrierId: string | null
  phone: string
}

export function listDrivers(query?: string) {
  const trimmed = query?.trim()
  const path = trimmed
    ? `/api/drivers?q=${encodeURIComponent(trimmed)}`
    : '/api/drivers'
  return apiGet<Driver[]>(path)
}

export function listDriverCarriers() {
  return apiGet<Carrier[]>('/api/carriers')
}

export function createDriver(payload: DriverPayload) {
  return apiPost<Driver>('/api/drivers', payload)
}

export function updateDriver(id: string, payload: DriverPayload) {
  return apiPut<Driver>(`/api/drivers/${encodeURIComponent(id)}`, payload)
}

export function deleteDriver(id: string) {
  return apiDelete(`/api/drivers/${encodeURIComponent(id)}`)
}
