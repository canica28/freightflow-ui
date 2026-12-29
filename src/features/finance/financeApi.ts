import { apiGet, apiPatch } from '../../shared/api'
import type { Load } from '../../shared/types'

export interface FinanceSummary {
  assignedLoadCount: number
  assignedRevenue: number
  carrierCosts: number
  directCosts: number
  grossMargin: number
  marginPercent: number
  loads: Load[]
}

export interface UpdateRatesPayload {
  revenue: number
  cost: number
  extra: number
}

export function getFinanceSummary() {
  return apiGet<FinanceSummary>('/api/finance/summary')
}

export function updateLoadRates(id: string, payload: UpdateRatesPayload) {
  return apiPatch<Load>(`/api/loads/${encodeURIComponent(id)}/rates`, payload)
}
