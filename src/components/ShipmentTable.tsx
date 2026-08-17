import { useEffect, useRef } from 'react'
import type { Shipment, SortField, SortSpec } from '../domain/types'
import type { SelectionApi } from '../hooks/useSelection'
import { isLate } from '../lib/query'
import { pluralize } from '../lib/format'
import { ShipmentRow } from './ShipmentRow'

interface Column {
  key: string
  label: string
  sortField?: SortField
  numeric?: boolean
}

const COLUMNS: readonly Column[] = [
  { key: 'reference', label: 'Reference', sortField: 'reference' },
  { key: 'customer', label: 'Customer', sortField: 'customer' },
  { key: 'route', label: 'Route' },
  { key: 'status', label: 'Status', sortField: 'status' },
  { key: 'carrier', label: 'Carrier', sortField: 'carrier' },
  { key: 'weight', label: 'Weight', sortField: 'weightKg', numeric: true },
  { key: 'promised', label: 'Promised', sortField: 'promisedAt' },
  { key: 'updated', label: 'Updated', sortField: 'updatedAt' },
]

function ariaSortFor(column: Column, sort: SortSpec): 'ascending' | 'descending' | 'none' {
  if (!column.sortField || column.sortField !== sort.field) return 'none'
  return sort.direction === 'asc' ? 'ascending' : 'descending'
}

export interface ShipmentTableProps {
  shipments: readonly Shipment[]
  selection: SelectionApi
  sort: SortSpec
  onSortChange: (field: SortField) => void
  onOpen: (id: string) => void
  activeShipmentId: string | null
  now: number
  isBusy?: boolean
}

export function ShipmentTable({
  shipments,
  selection,
  sort,
  onSortChange,
  onOpen,
  activeShipmentId,
  now,
  isBusy = false,
}: ShipmentTableProps) {
  const selectAllRef = useRef<HTMLInputElement>(null)

  // `indeterminate` is a DOM property with no HTML attribute, so it has to be
  // set imperatively after every render that can change it.
  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = selection.someVisibleSelected
    }
  }, [selection.someVisibleSelected])

  return (
    <div className="table-wrap">
      <table className="table" aria-busy={isBusy}>
        <caption className="visually-hidden">
          {pluralize(shipments.length, 'shipment')} matching the current filters. Use the column
          headers to sort.
        </caption>

        <thead>
          <tr>
            <th scope="col" className="table__head table__head--select">
              <input
                ref={selectAllRef}
                type="checkbox"
                className="table__checkbox"
                checked={selection.allVisibleSelected}
                disabled={shipments.length === 0}
                aria-label="Select all shipments on this page"
                onChange={(event) => selection.setAllVisible(event.target.checked)}
              />
            </th>

            {COLUMNS.map((column) => {
              const ariaSort = ariaSortFor(column, sort)
              const isSorted = ariaSort !== 'none'

              return (
                <th
                  key={column.key}
                  scope="col"
                  className={`table__head${column.numeric ? ' table__head--numeric' : ''}`}
                  aria-sort={column.sortField ? ariaSort : undefined}
                >
                  {column.sortField ? (
                    <button
                      type="button"
                      className={`table__sort${isSorted ? ' table__sort--active' : ''}`}
                      onClick={() => onSortChange(column.sortField as SortField)}
                    >
                      {column.label}
                      <span className="table__sort-indicator" aria-hidden="true">
                        {ariaSort === 'ascending' ? '▲' : ariaSort === 'descending' ? '▼' : '⇅'}
                      </span>
                    </button>
                  ) : (
                    column.label
                  )}
                </th>
              )
            })}
          </tr>
        </thead>

        <tbody>
          {shipments.map((shipment) => (
            <ShipmentRow
              key={shipment.id}
              shipment={shipment}
              isSelected={selection.isSelected(shipment.id)}
              isActive={shipment.id === activeShipmentId}
              isLate={isLate(shipment, now)}
              now={now}
              onToggleSelect={selection.toggle}
              onOpen={onOpen}
            />
          ))}
        </tbody>
      </table>
    </div>
  )
}
