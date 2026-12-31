import { useCallback, useEffect, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../../shared/api'
import {
  Button,
  ConfirmDialog,
  DataTable,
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
import type { DataTableColumn, SelectOption } from '../../shared/components'
import { EQUIPMENT_TYPES } from '../../shared/types'
import type { Carrier, EquipmentType } from '../../shared/types'
import { formatContactNumber, validateContactNumber } from '../../shared/utils'
import { CarrierInsuranceCard } from './CarrierInsuranceCard'
import { toInsuranceForm, toInsurancePayload } from './carrierInsuranceUtils'
import type { CarrierInsuranceForm } from './carrierInsuranceUtils'
import {
  createCarrier,
  deleteCarrier,
  listCarriers,
  lookupCarrierByMc,
  updateCarrier,
  uploadCarrierAttachment,
} from './carriersApi'
import type { CarrierPayload, FmcsaCarrierInfo } from './carriersApi'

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

interface CarrierFormState {
  name: string
  contact: string
  email: string
  phone: string
  equipment: EquipmentType
  expiry: string
  active: 'active' | 'inactive'
  dotNumber: string
  mcNumber: string
  safetyRating: string
  insurance: CarrierInsuranceForm
}

const EMPTY_FORM: CarrierFormState = {
  name: '',
  contact: '',
  email: '',
  phone: '',
  equipment: 'Dry Van',
  expiry: '',
  active: 'active',
  dotNumber: '',
  mcNumber: '',
  safetyRating: '',
  insurance: toInsuranceForm(null),
}

const EQUIPMENT_OPTIONS: SelectOption[] = EQUIPMENT_TYPES.map((e) => ({
  value: e,
  label: e,
}))

const STATUS_OPTIONS: SelectOption[] = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
]

function toFormState(carrier?: Carrier): CarrierFormState {
  if (!carrier) return { ...EMPTY_FORM }
  return {
    name: carrier.name ?? '',
    contact: carrier.contact ?? '',
    email: carrier.email ?? '',
    phone: formatContactNumber(carrier.phone),
    equipment: carrier.equipment ?? 'Dry Van',
    expiry: carrier.expiry ?? '',
    active: carrier.active === false ? 'inactive' : 'active',
    dotNumber: carrier.dotNumber ?? '',
    mcNumber: carrier.mcNumber ?? '',
    safetyRating: carrier.safetyRating ?? '',
    insurance: toInsuranceForm(carrier.insurance),
  }
}

export function CarriersPage() {
  const [carriers, setCarriers] = useState<Carrier[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Carrier | null>(null)
  const [form, setForm] = useState<CarrierFormState>(() => toFormState())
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

  const fetchCarriers = useCallback(async (query: string) => {
    setLoading(true)
    setLoadError(null)
    try {
      const data = await listCarriers(query)
      setCarriers(data)
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Unable to load carriers. Make sure freightflow-api is running.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchCarriers(search)
    }, 200)
    return () => window.clearTimeout(timer)
  }, [search, fetchCarriers])

  function openNewModal() {
    setEditing(null)
    setForm(toFormState())
    setFieldErrors({})
    setSubmitError(null)
    setConfirmDelete(false)
    setMcLookupInput('')
    setLookupError(null)
    setFmcsaResult(null)
    setStagedFiles([])
    setModalOpen(true)
  }

  function handleStageFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setStagedFiles((prev) => [...prev, { attachmentType: stagedType, file }])
    e.target.value = ''
  }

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

  function openEditModal(carrier: Carrier) {
    setEditing(carrier)
    setForm(toFormState(carrier))
    setFieldErrors({})
    setSubmitError(null)
    setConfirmDelete(false)
    setStagedFiles([])
    setModalOpen(true)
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

    setSubmitting(true)

    const payload: CarrierPayload = {
      name: form.name,
      contact: form.contact,
      email: form.email,
      phone: form.phone,
      equipment: form.equipment,
      expiry: form.expiry.trim() ? form.expiry.trim() : null,
      active: form.active === 'active',
      dotNumber: form.dotNumber.trim() || null,
      mcNumber: form.mcNumber.trim() || null,
      safetyRating: form.safetyRating.trim() || null,
      insurance: toInsurancePayload(form.insurance),
    }

    try {
      let savedCarrier: Carrier
      if (editing) {
        savedCarrier = await updateCarrier(editing.id, payload)
        setCarriers((prev) =>
          prev
            .map((c) => (c.id === savedCarrier.id ? savedCarrier : c))
            .sort((a, b) => a.name.localeCompare(b.name)),
        )
      } else {
        savedCarrier = await createCarrier(payload)
        setCarriers((prev) =>
          [...prev, savedCarrier].sort((a, b) => a.name.localeCompare(b.name)),
        )
      }
      for (const staged of stagedFiles) {
        await uploadCarrierAttachment(
          savedCarrier.id,
          staged.attachmentType,
          staged.file,
        )
      }
      setStagedFiles([])
      setModalOpen(false)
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
    if (!editing) return
    setSubmitting(true)
    setSubmitError(null)
    try {
      await deleteCarrier(editing.id)
      setCarriers((prev) => prev.filter((c) => c.id !== editing.id))
      setConfirmDelete(false)
      setModalOpen(false)
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Failed to delete carrier.',
      )
      setConfirmDelete(false)
    } finally {
      setSubmitting(false)
    }
  }

  const columns: DataTableColumn<Carrier>[] = [
    {
      key: 'name',
      header: 'Company',
      className: 'ff-link',
      render: (c) => (
        <Link
          to={`/carriers/${c.id}`}
          className="ff-link"
          style={{ textDecoration: 'none' }}
          onClick={(e) => e.stopPropagation()}
        >
          {c.name}
        </Link>
      ),
    },
    {
      key: 'contact',
      header: 'Contact',
      render: (c) => c.contact || '—',
    },
    {
      key: 'email',
      header: 'Email',
      render: (c) => c.email || '—',
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (c) => formatContactNumber(c.phone) || '—',
    },
    {
      key: 'equipment',
      header: 'Equipment',
      render: (c) => c.equipment || '—',
    },
    {
      key: 'expiry',
      header: 'Insurance expiry',
      render: (c) => c.expiry || '—',
    },
    {
      key: 'status',
      header: 'Status',
      render: (c) => <StatusTag status={c.active === false ? 'Inactive' : 'Active'} />,
    },
  ]

  return (
    <div>
      <PageHeader
        title="Carriers"
        subtitle="Manage your business directory."
        action={<Button onClick={openNewModal}>+ Add carrier</Button>}
      />

      <div className="ff-toolbar">
        <input
          className="ff-input"
          type="search"
          placeholder="Search company, contact, email, phone or equipment"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search carriers"
        />
      </div>

      {loadError ? (
        <Notice>
          <span>{loadError} </span>
          <button
            type="button"
            className="ff-btn-secondary"
            onClick={() => void fetchCarriers(search)}
          >
            Retry
          </button>
        </Notice>
      ) : null}

      <Panel
        title={
          loading
            ? 'Carriers'
            : `${carriers.length} ${carriers.length === 1 ? 'carrier' : 'carriers'}`
        }
        action={loading ? <Spinner /> : undefined}
      >
        <DataTable
          columns={columns}
          data={carriers}
          getRowKey={(c) => c.id}
          onRowClick={openEditModal}
          emptyMessage={
            loading
              ? 'Loading carriers…'
              : search.trim()
                ? 'No carriers match your search.'
                : 'No carriers yet. Click "+ Add carrier" to create one.'
          }
        />
      </Panel>

      <ModalDialog
        open={modalOpen}
        title={editing ? `Edit ${editing.name}` : 'New carrier'}
        subtitle="Business directory"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={(e) => void handleSubmit(e)}>
          {!editing ? (
            <div
              style={{
                padding: '12px 14px',
                background: 'var(--ff-surface-muted)',
                borderRadius: 7,
                marginBottom: 16,
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 650, marginBottom: 8 }}>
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

          {submitError ? (
            <div className="ff-field-error" style={{ marginBottom: 14 }}>
              {submitError}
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
                if (fieldErrors.phone) {
                  setFieldErrors((prev) => ({ ...prev, phone: '' }))
                }
              }}
            />
            <SelectInput
              label="Equipment"
              required
              options={EQUIPMENT_OPTIONS}
              value={form.equipment}
              error={fieldErrors.equipment}
              onChange={(e) =>
                setForm((f) => ({ ...f, equipment: e.target.value as EquipmentType }))
              }
            />
            <SelectInput
              label="Status"
              required
              options={STATUS_OPTIONS}
              value={form.active}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  active: e.target.value as 'active' | 'inactive',
                }))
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
              <input
                type="file"
                className="ff-input"
                onChange={handleStageFile}
              />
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
              {editing ? (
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
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </button>
              <button type="submit" className="ff-btn-primary" disabled={submitting}>
                {submitting ? 'Saving…' : 'Save carrier'}
              </button>
            </div>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={confirmDelete && Boolean(editing)}
        title="Delete carrier"
        message={`Are you sure you want to delete "${editing?.name ?? ''}"? This action cannot be undone.`}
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
              {fmcsaResult.dbaName ? (
                <div className="ff-detail-field full">
                  <span className="ff-detail-label">DBA Name</span>
                  <span>{fmcsaResult.dbaName}</span>
                </div>
              ) : null}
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
              <div className="ff-detail-field">
                <span className="ff-detail-label">Fleet Size</span>
                <span>
                  {fmcsaResult.totalPowerUnits ?? '—'} trucks ·{' '}
                  {fmcsaResult.totalDrivers ?? '—'} drivers
                </span>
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
