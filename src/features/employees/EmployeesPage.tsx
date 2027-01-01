import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError } from '../../shared/api'
import {
  Button,
  ConfirmDialog,
  DataTable,
  FormGrid,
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
import type { Employee, UserRole } from '../../shared/types'
import {
  createEmployee,
  deleteEmployee,
  listEmployees,
  updateEmployee,
} from './employeesApi'

const ROLE_OPTIONS: SelectOption[] = [
  { value: 'ADMIN', label: 'Admin' },
  { value: 'OPERATION_MANAGER', label: 'Operation Manager' },
  { value: 'DISPATCHER', label: 'Dispatcher' },
]

const STATUS_OPTIONS: SelectOption[] = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
]

function formatRoleLabel(role: UserRole): string {
  if (role === 'ADMIN') return 'Admin'
  if (role === 'OPERATION_MANAGER') return 'Operation Manager'
  return 'Dispatcher'
}

export function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Employee | null>(null)
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    role: 'OPERATION_MANAGER' as UserRole,
    active: 'active' as 'active' | 'inactive',
  })
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    let cancelled = false
    listEmployees()
      .then((data) => {
        if (!cancelled) {
          setEmployees(data)
          setLoadError(null)
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Unable to load employees.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  function openNewModal() {
    setEditing(null)
    setForm({
      fullName: '',
      email: '',
      password: '',
      role: 'OPERATION_MANAGER',
      active: 'active',
    })
    setSubmitError(null)
    setConfirmDelete(false)
    setModalOpen(true)
  }

  function openEditModal(emp: Employee) {
    setEditing(emp)
    setForm({
      fullName: emp.fullName,
      email: emp.email,
      password: '',
      role: emp.role,
      active: emp.active ? 'active' : 'inactive',
    })
    setSubmitError(null)
    setConfirmDelete(false)
    setModalOpen(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitError(null)
    setSubmitting(true)
    try {
      if (editing) {
        const updated = await updateEmployee(editing.id, {
          fullName: form.fullName.trim(),
          role: form.role,
          active: form.active === 'active',
          password: form.password.trim() ? form.password.trim() : undefined,
        })
        setEmployees((prev) =>
          prev
            .map((emp) => (emp.id === updated.id ? updated : emp))
            .sort((a, b) => a.fullName.localeCompare(b.fullName)),
        )
      } else {
        const created = await createEmployee({
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role,
        })
        setEmployees((prev) =>
          [...prev, created].sort((a, b) => a.fullName.localeCompare(b.fullName)),
        )
      }
      setModalOpen(false)
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : 'Failed to save employee.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleConfirmDelete() {
    if (!editing) return
    setSubmitting(true)
    try {
      await deleteEmployee(editing.id)
      setEmployees((prev) => prev.filter((e) => e.id !== editing.id))
      setConfirmDelete(false)
      setModalOpen(false)
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to delete employee.')
      setConfirmDelete(false)
    } finally {
      setSubmitting(false)
    }
  }

  const columns: DataTableColumn<Employee>[] = [
    { key: 'fullName', header: 'Employee', className: 'ff-link', render: (e) => e.fullName },
    { key: 'email', header: 'Email', render: (e) => e.email },
    { key: 'role', header: 'Role', render: (e) => formatRoleLabel(e.role) },
    {
      key: 'active',
      header: 'Status',
      render: (e) => <StatusTag status={e.active ? 'Active' : 'Inactive'} />,
    },
    {
      key: 'createdAt',
      header: 'Created',
      render: (e) => (e.createdAt ? new Date(e.createdAt).toLocaleDateString() : '—'),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Employees"
        subtitle="Manage Admins, Operation Managers, and Dispatchers."
        action={<Button onClick={openNewModal}>+ Add Employee</Button>}
      />

      {loadError ? <Notice>{loadError}</Notice> : null}

      <Panel
        title={
          loading
            ? 'Employees'
            : `${employees.length} ${employees.length === 1 ? 'employee' : 'employees'}`
        }
        action={loading ? <Spinner /> : undefined}
      >
        <DataTable
          columns={columns}
          data={employees}
          getRowKey={(e) => e.id}
          onRowClick={openEditModal}
          emptyMessage={loading ? 'Loading employees…' : 'No employees found.'}
        />
      </Panel>

      <ModalDialog
        open={modalOpen}
        title={editing ? `Edit Employee — ${editing.fullName}` : 'Add New Employee'}
        subtitle="Assign role and login credentials"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={(e) => void handleSubmit(e)}>
          {submitError ? (
            <div className="ff-field-error" style={{ marginBottom: 14 }}>
              {submitError}
            </div>
          ) : null}

          <FormGrid>
            <TextInput
              label="Full name"
              required
              value={form.fullName}
              onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
            />
            <TextInput
              label="Email"
              type="email"
              required
              disabled={Boolean(editing)}
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
            <SelectInput
              label="Role"
              required
              options={ROLE_OPTIONS}
              value={form.role}
              onChange={(e) => setForm((f) => ({ ...f, role: e.target.value as UserRole }))}
            />
            <TextInput
              label={editing ? 'New password (optional)' : 'Password'}
              type="password"
              required={!editing}
              minLength={6}
              placeholder={editing ? 'Leave blank to keep current' : 'At least 6 characters'}
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            />
            {editing ? (
              <SelectInput
                label="Status"
                required
                options={STATUS_OPTIONS}
                value={form.active}
                onChange={(e) =>
                  setForm((f) => ({ ...f, active: e.target.value as 'active' | 'inactive' }))
                }
              />
            ) : null}
          </FormGrid>

          <div className="ff-actions-split">
            <div>
              {editing ? (
                <button
                  type="button"
                  className="ff-btn-danger"
                  disabled={submitting}
                  onClick={() => setConfirmDelete(true)}
                >
                  Delete employee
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
                {submitting ? 'Saving…' : 'Save employee'}
              </button>
            </div>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={confirmDelete && Boolean(editing)}
        title="Delete employee"
        message={`Are you sure you want to delete "${editing?.fullName ?? ''}"?`}
        confirmLabel="Confirm delete"
        confirming={submitting}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  )
}
