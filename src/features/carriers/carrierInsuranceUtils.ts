import type { CarrierInsurance } from '../../shared/types'

export interface InsuranceCoverageForm {
  limit: string
  expiry: string
  provider: string
  policyNumber: string
}

export interface CarrierInsuranceForm {
  currency: 'CAD' | 'USD'
  general: InsuranceCoverageForm
  auto: InsuranceCoverageForm
  cargo: InsuranceCoverageForm
}

export function toInsuranceForm(ins?: CarrierInsurance | null): CarrierInsuranceForm {
  const empty: InsuranceCoverageForm = { limit: '', expiry: '', provider: '', policyNumber: '' }
  if (!ins) {
    return {
      currency: 'CAD',
      general: { ...empty },
      auto: { ...empty },
      cargo: { ...empty },
    }
  }
  const mapCov = (c?: CarrierInsurance['general']): InsuranceCoverageForm => ({
    limit: c?.limit != null ? String(c.limit) : '',
    expiry: c?.expiry ?? '',
    provider: c?.provider ?? '',
    policyNumber: c?.policyNumber ?? '',
  })
  return {
    currency: ins.currency === 'USD' ? 'USD' : 'CAD',
    general: mapCov(ins.general),
    auto: mapCov(ins.auto),
    cargo: mapCov(ins.cargo),
  }
}

export function toInsurancePayload(form: CarrierInsuranceForm): CarrierInsurance {
  const mapCov = (c: InsuranceCoverageForm) => ({
    limit: c.limit.trim() ? Number(c.limit) : null,
    expiry: c.expiry.trim() || null,
    provider: c.provider.trim() || null,
    policyNumber: c.policyNumber.trim() || null,
  })
  return {
    currency: form.currency,
    general: mapCov(form.general),
    auto: mapCov(form.auto),
    cargo: mapCov(form.cargo),
  }
}
