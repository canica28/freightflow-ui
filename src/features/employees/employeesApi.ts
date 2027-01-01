import { apiDelete, apiGet, apiPost, apiPut } from '../../shared/api'
import type { Employee, UserRole } from '../../shared/types'

export interface CreateEmployeePayload {
  fullName: string
  email: string
  password: string
  role: UserRole
}

export interface UpdateEmployeePayload {
  fullName: string
  role: UserRole
  active: boolean
  password?: string
}

export function listEmployees() {
  return apiGet<Employee[]>('/api/employees')
}

export function createEmployee(payload: CreateEmployeePayload) {
  return apiPost<Employee>('/api/employees', payload)
}

export function updateEmployee(id: string, payload: UpdateEmployeePayload) {
  return apiPut<Employee>(`/api/employees/${encodeURIComponent(id)}`, payload)
}

export function deleteEmployee(id: string) {
  return apiDelete(`/api/employees/${encodeURIComponent(id)}`)
}
