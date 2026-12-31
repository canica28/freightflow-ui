import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { CustomerFormPage } from './CustomerFormPage'
import * as customersApi from './customersApi'
import { CustomersPage } from './index'

vi.mock('./customersApi')

const SAMPLE_CUSTOMERS = [
  {
    id: 'c-1',
    name: 'Maple Retail',
    contact: 'Emily Martin',
    phone: '4162629211',
    email: 'emily@example.com',
    city: 'Toronto, ON',
    terms: 'Net 30',
  },
  {
    id: 'c-2',
    name: 'Summit Foods',
    contact: 'James Wilson',
    email: 'james@example.com',
    city: 'Milton, ON',
    terms: 'Net 45',
  },
]

describe('CustomersPage & CustomerFormPage', () => {
  it('loads and displays customers with auto-formatted contact numbers', async () => {
    vi.mocked(customersApi.listCustomers).mockResolvedValueOnce(SAMPLE_CUSTOMERS)

    render(
      <MemoryRouter>
        <CustomersPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Maple Retail')).toBeInTheDocument()
    expect(screen.getByText('(416) 262-9211')).toBeInTheDocument()
    expect(screen.getByText('2 customers')).toBeInTheDocument()
  })

  it('creates a new account on the dedicated CustomerFormPage', async () => {
    vi.mocked(customersApi.createCustomer).mockResolvedValueOnce({
      id: 'c-3',
      name: 'Apex Supply',
      contact: 'Jordan Lee',
      phone: '416-555-0123',
      email: 'jordan@apex.com',
      city: 'Ottawa, ON',
      terms: 'Net 30',
    })

    render(
      <MemoryRouter initialEntries={['/customers/new']}>
        <Routes>
          <Route path="/customers/new" element={<CustomerFormPage />} />
          <Route path="/customers/:id" element={<div>Account Detail</div>} />
        </Routes>
      </MemoryRouter>,
    )

    fireEvent.change(screen.getByLabelText('Company name'), { target: { value: 'Apex Supply' } })
    fireEvent.change(screen.getByLabelText('Contact'), { target: { value: 'Jordan Lee' } })
    fireEvent.change(screen.getByLabelText('Contact number'), { target: { value: '416-555-0123' } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'jordan@apex.com' } })
    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Ottawa, ON' } })

    fireEvent.click(screen.getByRole('button', { name: 'Save account' }))

    expect(await screen.findByText('Account Detail')).toBeInTheDocument()
    expect(customersApi.createCustomer).toHaveBeenCalledWith({
      name: 'Apex Supply',
      contact: 'Jordan Lee',
      phone: '416-555-0123',
      email: 'jordan@apex.com',
      city: 'Ottawa, ON',
      terms: 'Net 30',
    })
  })

  it('rejects an invalid contact number before calling the API', async () => {
    render(
      <MemoryRouter initialEntries={['/customers/new']}>
        <Routes>
          <Route path="/customers/new" element={<CustomerFormPage />} />
        </Routes>
      </MemoryRouter>,
    )

    fireEvent.change(screen.getByLabelText('Company name'), { target: { value: 'Apex Supply' } })
    fireEvent.change(screen.getByLabelText('Contact'), { target: { value: 'Jordan Lee' } })
    fireEvent.change(screen.getByLabelText('Contact number'), { target: { value: 'not-a-phone' } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'jordan@apex.com' } })
    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Ottawa, ON' } })

    fireEvent.click(screen.getByRole('button', { name: 'Save account' }))

    expect(
      await screen.findByText('Enter a valid contact number (7–15 digits).'),
    ).toBeInTheDocument()
    expect(customersApi.createCustomer).not.toHaveBeenCalled()
  })

  it('displays an error notice when loading customers fails', async () => {
    vi.mocked(customersApi.listCustomers).mockRejectedValueOnce(new Error('Network down'))

    render(
      <MemoryRouter>
        <CustomersPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText(/Network down/)).toBeInTheDocument()
  })
})
