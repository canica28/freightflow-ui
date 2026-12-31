import { useEffect, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ApiError } from '../../shared/api'
import {
  ConfirmDialog,
  FormGrid,
  FormSection,
  ModalDialog,
  Notice,
  PageHeader,
  Panel,
  SelectInput,
  Spinner,
  StatusTag,
  TextInput,
} from '../../shared/components'
import type { SelectOption } from '../../shared/components'
import { formatContactNumber, validateContactNumber } from '../../shared/utils'
import { CarrierInsuranceCard } from './CarrierInsuranceCard'
import { toInsuranceForm, toInsurancePayload } from './carrierInsuranceUtils'
import type { CarrierInsuranceForm } from './carrierInsuranceUtils'
import {
  createCarrier,
  deleteCarrier,
  getCarrier,
  lookupCarrierByMc,
  updateCarrier,
  uploadCarrierAttachment,
} from './carriersApi'
import type { CarrierPayload, FmcsaCarrierInfo } from './carriersApi'

const STATUS_OPTIONS: SelectOption[] = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
]

const ATTACHMENT_TYPE_OPTIONS: SelectOption[] = [
  { value: 'Contract', label: 'Contract' },
  { value: 'Carrier Packet', label: 'Carrier Packet' },
  { value: 'Certificate of Insurance', label: 'Certificate of Insurance' },
  { value: 'W-9 / Tax', label: 'W-9 / Tax' },
  { value: 'Authority', label: 'Authority' },
  { value: 'Other', label: 'Other' },
]

interface StagedAttachment {
  attachmentType: string
  file: File
}

export function CarrierFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  const navigate = useNavigate()

  const [form, setForm] = useState({
    name: '',
    contact: '',
    email: '',
    phone: '',
    active: 'active' as 'active' | 'inactive',
    dotNumber: '',
    mcNumber: '',
    safetyRating: '',
    insurance: toInsuranceForm(null) as CarrierInsuranceForm,
  })
  const [loading, setLoading] = useState(isEdit)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const [mcLookupInput, setMcLookupInput] = useState('')
  const [lookingUp, setLookingUp] = useState(false)
  const [lookupError, setLookupError] = useState<string | null>(null)
  const [fmcsaResult, setFmcsaResult] = useState<FmcsaCarrierInfo | null>(null)

  const [stagedType, setStagedType] = useState('Certificate of Insurance')
  const [stagedFiles, setStagedFiles] = useState<StagedAttachment[]>([])

  useEffect(() => {
    if (!id) return
    let cancelled = false
    getCarrier(id)
      .then((c) => {
        if (cancelled) return
        setForm({
          name: c.name ?? '',
          contact: c.contact ?? '',
          email: c.email ?? '',
          phone: formatContactNumber(c.phone),
          active: c.active === false ? 'inactive' : 'active',
          dotNumber: c.dotNumber ?? '',
          mcNumber: c.mcNumber ?? '',
          safetyRating: c.safetyRating ?? '',
          insurance: toInsuranceForm(c.insurance),
        })
      })
      .catch((err) => {
        if (!cancelled) {
          setSubmitError(err instanceof Error ? err.message : 'Unable to load carrier.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id])

  async function handleFmcsaLookup() {
    const trimmed = mcLookupInput.trim()
    if (!trimmed) {
      setLookupError('Enter an MC number to look up (e.g. MC170846).')
      return
    }
    setLookingUp(true)
    setLookupError(null)
    try {
      const info = await lookupCarrierByMc(trimmed)
      setFmcsaResult(info)
    } catch (err) {
      setLookupError(
        err instanceof ApiError ? err.message : 'Unable to look up MC number in FMCSA.',
      )
    } finally {
      setLookingUp(false)
    }
  }

  function handleConfirmFmcsa() {
    if (!fmcsaResult) return
    setForm((f) => ({
      ...f,
      name: fmcsaResult.legalName || fmcsaResult.dbaName || f.name,
      phone: fmcsaResult.phone ? formatContactNumber(fmcsaResult.phone) : f.phone,
      mcNumber: fmcsaResult.mcNumber || f.mcNumber,
      dotNumber: fmcsaResult.dotNumber || f.dotNumber,
      safetyRating: fmcsaResult.safetyRating || f.safetyRating,
      active: fmcsaResult.allowedToOperate ? 'active' : 'inactive',
    }))
    setFmcsaResult(null)
  }

  function handleStageFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setStagedFiles((prev) => [...prev, { attachmentType: stagedType, file }])
    e.target.value = ''
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setFieldErrors({})
    setSubmitError(null)

    const phoneError = validateContactNumber(form.phone)
    if (phoneError) {
      setFieldErrors({ phone: phoneError })
      return
    }

    const payload: CarrierPayload = {
      name: form.name,
      contact: form.contact,
      email: form.email,
      phone: form.phone,
      expiry: null,
      active: form.active === 'active',
      dotNumber: form.dotNumber.trim() || null,
      mcNumber: form.mcNumber.trim() || null,
      safetyRating: form.safetyRating.trim() || null,
      insurance: toInsurancePayload(form.insurance),
    }

    setSubmitting(true)
    try {
      const saved = id
        ? await updateCarrier(id, payload)
        : await createCarrier(payload)
      for (const staged of stagedFiles) {
        await uploadCarrierAttachment(saved.id, staged.attachmentType, staged.file)
      }
      navigate(`/carriers/${saved.id}`)
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitError(err.message)
        if (err.fieldErrors) setFieldErrors(err.fieldErrors)
      } else {
        setSubmitError('Failed to save carrier.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  async function handleConfirmDelete() {
    if (!id) return
    setSubmitting(true)
    try {
      await deleteCarrier(id)
      navigate('/carriers')
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to delete carrier.')
      setConfirmDelete(false)
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="ff-panel" style={{ padding: 24 }}>
        <Spinner />
      </div>
    )
  }

  return (
    <div className="ff-form-page">
      <div style={{ marginBottom: 10 }}>
        <Link to={id ? `/carriers/${id}` : '/carriers'} className="ff-link" style={{ fontSize: 13 }}>
          ← {id ? 'Back to Carrier Profile' : 'All Carriers'}
        </Link>
      </div>

      <PageHeader
        title={isEdit ? `Edit Carrier — ${form.name || ''}` : 'New Carrier'}
        subtitle="Add carrier details, FMCSA lookup, insurance coverages, and packet attachments."
      />

      {submitError ? <Notice>{submitError}</Notice> : null}

      <Panel title="Carrier Information">
        <form onSubmit={(e) => void handleSubmit(e)} style={{ padding: 20 }}>
          {!isEdit ? (
            <div
              style={{
                padding: '12px 14px',
                background: 'var(--ff-surface-muted)',
                borderRadius: 7,
                marginBottom: 18,
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 8 }}>
                FMCSA QCMobile Lookup by MC #
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="ff-input"
                  type="text"
                  placeholder="Enter MC # (e.g. MC170846 or 170846)"
                  aria-label="FMCSA MC number lookup"
                  value={mcLookupInput}
                  onChange={(e) => setMcLookupInput(e.target.value)}
                />
                <button
                  type="button"
                  className="ff-btn-secondary"
                  disabled={lookingUp}
                  onClick={() => void handleFmcsaLookup()}
                  style={{ whiteSpace: 'nowrap' }}
                >
                  {lookingUp ? 'Looking up…' : 'Lookup MC #'}
                </button>
              </div>
              {lookupError ? (
                <div className="ff-field-error" style={{ marginTop: 6 }}>
                  {lookupError}
                </div>
              ) : null}
            </div>
          ) : null}

          <FormGrid>
            <TextInput
              label="Legal company name"
              required
              value={form.name}
              error={fieldErrors.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
            <TextInput
              label="Dispatch contact"
              required
              value={form.contact}
              error={fieldErrors.contact}
              onChange={(e) => setForm((f) => ({ ...f, contact: e.target.value }))}
            />
            <TextInput
              label="Email"
              type="email"
              required
              value={form.email}
              error={fieldErrors.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
            <TextInput
              label="Phone"
              type="tel"
              placeholder="(416) 555-0101"
              required
              value={form.phone}
              error={fieldErrors.phone}
              onBlur={() =>
                setForm((f) => ({ ...f, phone: formatContactNumber(f.phone) }))
              }
              onChange={(e) => {
                setForm((f) => ({ ...f, phone: e.target.value }))
                if (fieldErrors.phone) setFieldErrors((p) => ({ ...p, phone: '' }))
              }}
            />
            <SelectInput
              label="Status"
              required
              options={STATUS_OPTIONS}
              value={form.active}
              onChange={(e) =>
                setForm((f) => ({ ...f, active: e.target.value as 'active' | 'inactive' }))
              }
            />
            <TextInput
              label="MC Number"
              placeholder="e.g. MC170846"
              value={form.mcNumber}
              onChange={(e) => setForm((f) => ({ ...f, mcNumber: e.target.value }))}
            />
            <TextInput
              label="US DOT Number"
              placeholder="e.g. 208105"
              value={form.dotNumber}
              onChange={(e) => setForm((f) => ({ ...f, dotNumber: e.target.value }))}
            />
          </FormGrid>

          <CarrierInsuranceCard
            value={form.insurance}
            onChange={(next) => setForm((f) => ({ ...f, insurance: next }))}
          />

          <FormSection title="Attachments (Contract, Carrier Packet, COI)" />
          <FormGrid>
            <SelectInput
              label="Attachment type"
              options={ATTACHMENT_TYPE_OPTIONS}
              value={stagedType}
              onChange={(e) => setStagedType(e.target.value)}
            />
            <label className="ff-field">
              <span>Add attachment (PDF / image)</span>
              <input type="file" className="ff-input" onChange={handleStageFile} />
            </label>
          </FormGrid>
          {stagedFiles.length > 0 ? (
            <div className="ff-timeline" style={{ marginTop: 10 }}>
              {stagedFiles.map((item, idx) => (
                <div key={`${item.file.name}-${idx}`} className="ff-timeline-item">
                  <div>
                    <StatusTag status={item.attachmentType} />{' '}
                    <span style={{ marginLeft: 6, fontWeight: 600 }}>
                      {item.file.name}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="ff-btn-secondary"
                    style={{ padding: '3px 8px', fontSize: 11 }}
                    onClick={() =>
                      setStagedFiles((prev) => prev.filter((_, i) => i !== idx))
                    }
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          <div className="ff-actions-split">
            <div>
              {isEdit ? (
                <button
                  type="button"
                  className="ff-btn-danger"
                  disabled={submitting}
                  onClick={() => setConfirmDelete(true)}
                >
                  Delete carrier
                </button>
              ) : null}
            </div>
            <div className="ff-actions" style={{ marginTop: 0 }}>
              <button
                type="button"
                className="ff-btn-secondary"
                disabled={submitting}
                onClick={() => navigate(id ? `/carriers/${id}` : '/carriers')}
              >
                Cancel
              </button>
              <button type="submit" className="ff-btn-primary" disabled={submitting}>
                {submitting ? 'Saving…' : 'Save carrier'}
              </button>
            </div>
          </div>
        </form>
      </Panel>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete carrier"
        message={`Are you sure you want to delete "${form.name}"? This action cannot be undone.`}
        confirmLabel="Confirm delete"
        confirming={submitting}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void handleConfirmDelete()}
      />

      <ModalDialog
        open={Boolean(fmcsaResult)}
        title="FMCSA Carrier Found — Confirm Details"
        subtitle="Verify the information pulled from FMCSA QCMobile before pre-populating the carrier form."
        onClose={() => setFmcsaResult(null)}
      >
        {fmcsaResult ? (
          <div>
            <div className="ff-collapsible-body" style={{ padding: 0, marginBottom: 16 }}>
              <div className="ff-detail-field full">
                <span className="ff-detail-label">Legal Company Name</span>
                <strong>{fmcsaResult.legalName || '—'}</strong>
              </div>
              <div className="ff-detail-field">
                <span className="ff-detail-label">MC Number</span>
                <span>{fmcsaResult.mcNumber}</span>
              </div>
              <div className="ff-detail-field">
                <span className="ff-detail-label">US DOT Number</span>
                <span>{fmcsaResult.dotNumber || '—'}</span>
              </div>
              <div className="ff-detail-field">
                <span className="ff-detail-label">Operating Status</span>
                <StatusTag status={fmcsaResult.operatingStatus} />
              </div>
              <div className="ff-detail-field">
                <span className="ff-detail-label">Authority / Safety</span>
                <span>
                  {fmcsaResult.authorityStatus} · {fmcsaResult.safetyRating}
                </span>
              </div>
              <div className="ff-detail-field">
                <span className="ff-detail-label">Phone</span>
                <span>{formatContactNumber(fmcsaResult.phone) || '—'}</span>
              </div>
              <div className="ff-detail-field full">
                <span className="ff-detail-label">Physical Address</span>
                <span>{fmcsaResult.address || '—'}</span>
              </div>
            </div>
            <div className="ff-actions">
              <button
                type="button"
                className="ff-btn-secondary"
                onClick={() => setFmcsaResult(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="ff-btn-primary"
                onClick={handleConfirmFmcsa}
              >
                Confirm & Pre-populate
              </button>
            </div>
          </div>
        ) : null}
      </ModalDialog>
    </div>
  )
}
