import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import * as employeesApi from './employeesApi'
import { EmployeesPage } from './EmployeesPage'

vi.mock('./employeesApi')

describe('EmployeesPage', () => {
  it('lists employees and creates a new Operation Manager with password', async () => {
    vi.mocked(employeesApi.listEmployees).mockResolvedValueOnce([
      {
        id: 'u-1',
        fullName: 'System Admin',
        email: 'admin@freightflow.com',
        role: 'ADMIN',
        active: true,
        createdAt: '2027-01-01T12:00:00Z',
      },
    ])
    vi.mocked(employeesApi.createEmployee).mockResolvedValueOnce({
      id: 'u-2',
      fullName: 'Alice Manager',
      email: 'alice@freightflow.com',
      role: 'OPERATION_MANAGER',
      active: true,
      createdAt: '2027-01-01T12:05:00Z',
    })

    render(<EmployeesPage />)

    expect(await screen.findByText('System Admin')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '+ Add Employee' }))
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Alice Manager' } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'alice@freightflow.com' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Secret@123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save employee' }))

    expect(await screen.findByText('Alice Manager')).toBeInTheDocument()
    expect(employeesApi.createEmployee).toHaveBeenCalledWith({
      fullName: 'Alice Manager',
      email: 'alice@freightflow.com',
      password: 'Secret@123',
      role: 'OPERATION_MANAGER',
    })
  })
})
