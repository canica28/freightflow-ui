import { MemoryRouter } from 'react-router-dom'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CustomersPage } from './index'
import * as customersApi from './customersApi'

vi.mock('./customersApi')

const SAMPLE_CUSTOMERS = [
  {
    id: 'c-1',
    name: 'Maple Retail',
    contact: 'Emily Martin',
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

describe('CustomersPage', () => {
  it('loads and displays customers in the table', async () => {
    vi.mocked(customersApi.listCustomers).mockResolvedValueOnce(SAMPLE_CUSTOMERS)

    render(
      <MemoryRouter>
        <CustomersPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Maple Retail')).toBeInTheDocument()
    expect(screen.getByText('Summit Foods')).toBeInTheDocument()
    expect(screen.getByText('2 customers')).toBeInTheDocument()
  })

  it('creates a new customer through the modal form', async () => {
    vi.mocked(customersApi.listCustomers).mockResolvedValueOnce([SAMPLE_CUSTOMERS[0]])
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
      <MemoryRouter>
        <CustomersPage />
      </MemoryRouter>,
    )
    await screen.findByText('Maple Retail')

    fireEvent.click(screen.getByRole('button', { name: '+ Add customer' }))

    fireEvent.change(screen.getByLabelText('Company name'), { target: { value: 'Apex Supply' } })
    fireEvent.change(screen.getByLabelText('Contact'), { target: { value: 'Jordan Lee' } })
    fireEvent.change(screen.getByLabelText('Contact number'), { target: { value: '416-555-0123' } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'jordan@apex.com' } })
    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Ottawa, ON' } })

    fireEvent.click(screen.getByRole('button', { name: 'Save customer' }))

    expect(await screen.findByText('Apex Supply')).toBeInTheDocument()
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
    vi.mocked(customersApi.listCustomers).mockResolvedValueOnce([SAMPLE_CUSTOMERS[0]])

    render(
      <MemoryRouter>
        <CustomersPage />
      </MemoryRouter>,
    )
    await screen.findByText('Maple Retail')

    fireEvent.click(screen.getByRole('button', { name: '+ Add customer' }))

    fireEvent.change(screen.getByLabelText('Company name'), { target: { value: 'Apex Supply' } })
    fireEvent.change(screen.getByLabelText('Contact'), { target: { value: 'Jordan Lee' } })
    fireEvent.change(screen.getByLabelText('Contact number'), { target: { value: 'not-a-phone' } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'jordan@apex.com' } })
    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Ottawa, ON' } })

    fireEvent.click(screen.getByRole('button', { name: 'Save customer' }))

    expect(
      await screen.findByText('Enter a valid contact number (7–15 digits).'),
    ).toBeInTheDocument()
    expect(customersApi.createCustomer).not.toHaveBeenCalled()
  })

  it('auto-formats raw contact numbers on fetch and in edit modal', async () => {
    vi.mocked(customersApi.listCustomers).mockResolvedValueOnce([
      {
        id: 'c-9',
        name: 'test',
        contact: 'test1',
        phone: '4162629211',
        email: 'test@yopmail.com',
        city: 'Milton',
        terms: 'Net 30',
      },
    ])

    render(
      <MemoryRouter>
        <CustomersPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('(416) 262-9211')).toBeInTheDocument()
    fireEvent.click(screen.getByText('test1'))
    expect(screen.getByLabelText('Contact number')).toHaveValue('(416) 262-9211')
  })

  it('edits and deletes an existing customer from the row modal', async () => {
    vi.mocked(customersApi.listCustomers).mockResolvedValueOnce(SAMPLE_CUSTOMERS)
    vi.mocked(customersApi.deleteCustomer).mockResolvedValueOnce(undefined)

    render(
      <MemoryRouter>
        <CustomersPage />
      </MemoryRouter>,
    )
    fireEvent.click(await screen.findByText('Emily Martin'))

    expect(screen.getByRole('dialog', { name: 'Edit Maple Retail' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Delete customer' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirm delete' }))

    await waitFor(() => {
      expect(customersApi.deleteCustomer).toHaveBeenCalledWith('c-1')
    })
    expect(screen.queryByText('Maple Retail')).not.toBeInTheDocument()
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
