import type { Load } from '../types'

export function formatCurrency(amount: number, currency = 'CAD') {
  return new Intl.NumberFormat('en-CA', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount)
}

export function calculateLoadMargin(load: Pick<Load, 'revenue' | 'cost' | 'extra'>) {
  return Number(load.revenue) - Number(load.cost) - Number(load.extra)
}

export function calculateMarginPercent(load: Pick<Load, 'revenue' | 'cost' | 'extra'>) {
  const revenue = Number(load.revenue)
  if (revenue <= 0) return 0
  return (calculateLoadMargin(load) / revenue) * 100
}

export function validateContactNumber(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return 'Contact number is required.'
  const digits = trimmed.replace(/\D/g, '')
  if (digits.length < 7 || digits.length > 15) {
    return 'Enter a valid contact number (7–15 digits).'
  }
  return null
}

export function formatContactNumber(value?: string | null): string {
  if (!value) return ''
  const trimmed = value.trim()
  if (!trimmed) return ''
  const digits = trimmed.replace(/\D/g, '')
  if (digits.length === 10) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
  }
  if (digits.length === 11 && digits.startsWith('1')) {
    return `+1 (${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`
  }
  if (digits.length === 7) {
    return `${digits.slice(0, 3)}-${digits.slice(3)}`
  }
  return trimmed
}
