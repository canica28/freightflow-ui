import type { ReactNode } from 'react'

export interface DataTableColumn<T> {
  key: string
  header: string
  render: (row: T) => ReactNode
  align?: 'left' | 'right'
  className?: string
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[]
  data: T[]
  getRowKey: (row: T) => string
  onRowClick?: (row: T) => void
  emptyMessage?: string
  toolbar?: ReactNode
}

export function DataTable<T>({
  columns,
  data,
  getRowKey,
  onRowClick,
  emptyMessage = 'No records found.',
  toolbar,
}: DataTableProps<T>) {
  return (
    <div>
      {toolbar ? <div className="ff-toolbar">{toolbar}</div> : null}
      <div className="ff-scroll">
        <table className="ff-table">
          <thead>
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={col.align === 'right' ? 'ff-align-right' : undefined}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row) => {
              const clickable = Boolean(onRowClick)
              return (
                <tr
                  key={getRowKey(row)}
                  className={clickable ? 'ff-table-row-clickable' : undefined}
                  onClick={clickable ? () => onRowClick?.(row) : undefined}
                  tabIndex={clickable ? 0 : undefined}
                  onKeyDown={
                    clickable
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            onRowClick?.(row)
                          }
                        }
                      : undefined
                  }
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={[
                        col.align === 'right' ? 'ff-align-right' : '',
                        col.className ?? '',
                      ]
                        .filter(Boolean)
                        .join(' ') || undefined}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
        {data.length === 0 ? <div className="ff-empty">{emptyMessage}</div> : null}
      </div>
    </div>
  )
}
