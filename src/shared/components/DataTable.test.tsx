import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DataTable } from './DataTable'
import type { DataTableColumn } from './DataTable'

interface Row {
  id: string
  name: string
}

const columns: DataTableColumn<Row>[] = [
  { key: 'id', header: 'ID', render: (r) => r.id },
  { key: 'name', header: 'Name', render: (r) => r.name },
]

describe('DataTable', () => {
  it('renders rows and invokes onRowClick when a row is clicked', () => {
    const onRowClick = vi.fn()
    const rows: Row[] = [
      { id: '1', name: 'Maple Retail' },
      { id: '2', name: 'Summit Foods' },
    ]

    render(
      <DataTable
        columns={columns}
        data={rows}
        getRowKey={(r) => r.id}
        onRowClick={onRowClick}
      />,
    )

    expect(screen.getByText('Maple Retail')).toBeInTheDocument()
    expect(screen.getByText('Summit Foods')).toBeInTheDocument()

    fireEvent.click(screen.getByText('Maple Retail'))
    expect(onRowClick).toHaveBeenCalledWith(rows[0])
  })

  it('renders empty message when data is empty', () => {
    render(
      <DataTable
        columns={columns}
        data={[]}
        getRowKey={(r) => r.id}
        emptyMessage="Nothing here yet."
      />,
    )

    expect(screen.getByText('Nothing here yet.')).toBeInTheDocument()
  })
})
