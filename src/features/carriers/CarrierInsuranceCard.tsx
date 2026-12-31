import type { CarrierInsuranceForm, InsuranceCoverageForm } from './carrierInsuranceUtils'

const COVERAGE_ROWS: Array<{ key: 'general' | 'auto' | 'cargo'; label: string }> = [
  { key: 'general', label: 'General' },
  { key: 'auto', label: 'Auto' },
  { key: 'cargo', label: 'Cargo' },
]

export function CarrierInsuranceCard({
  value,
  onChange,
}: {
  value: CarrierInsuranceForm
  onChange: (next: CarrierInsuranceForm) => void
}) {
  function updateCoverage(
    key: 'general' | 'auto' | 'cargo',
    patch: Partial<InsuranceCoverageForm>,
  ) {
    onChange({
      ...value,
      [key]: { ...value[key], ...patch },
    })
  }

  return (
    <div className="ff-insurance-card">
      <div className="ff-insurance-head">
        <div className="ff-insurance-title">
          <span className="ff-brand-badge" style={{ width: 22, height: 22, fontSize: 10 }} aria-hidden="true">
            IN
          </span>
          <span>Carrier Insurance</span>
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 600 }}>
          <span>Currency</span>
          <select
            className="ff-select"
            aria-label="Insurance currency"
            style={{ width: 'auto', padding: '5px 10px' }}
            value={value.currency}
            onChange={(e) =>
              onChange({ ...value, currency: e.target.value as 'CAD' | 'USD' })
            }
          >
            <option value="CAD">CAD</option>
            <option value="USD">USD</option>
          </select>
        </label>
      </div>

      <div className="ff-insurance-body">
        <div className="ff-insurance-cols">
          <span>Coverage</span>
          <span>Limit</span>
          <span>Expiration</span>
        </div>

        {COVERAGE_ROWS.map(({ key, label }) => {
          const cov = value[key]
          return (
            <div key={key} className="ff-insurance-row">
              <div className="ff-insurance-cov-label">{label}</div>
              <div className="ff-insurance-fields">
                <div className="ff-insurance-line">
                  <div className="ff-input-prefix-wrap">
                    <span className="ff-input-prefix">$</span>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      className="ff-input"
                      placeholder="e.g. 2000000"
                      aria-label={`${label} insurance limit`}
                      value={cov.limit}
                      onChange={(e) => updateCoverage(key, { limit: e.target.value })}
                    />
                  </div>
                  <input
                    type="date"
                    className="ff-input"
                    aria-label={`${label} insurance expiration`}
                    value={cov.expiry}
                    onChange={(e) => updateCoverage(key, { expiry: e.target.value })}
                  />
                </div>
                <div className="ff-insurance-line">
                  <input
                    type="text"
                    className="ff-input"
                    placeholder="Insurance provider (e.g. Intact Insurance)"
                    aria-label={`${label} insurance provider`}
                    value={cov.provider}
                    onChange={(e) => updateCoverage(key, { provider: e.target.value })}
                  />
                  <input
                    type="text"
                    className="ff-input"
                    placeholder="Policy #"
                    aria-label={`${label} insurance policy number`}
                    value={cov.policyNumber}
                    onChange={(e) =>
                      updateCoverage(key, { policyNumber: e.target.value })
                    }
                  />
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
