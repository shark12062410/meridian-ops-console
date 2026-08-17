import { memo } from 'react'
import type { Shipment } from '../domain/types'
import { formatDate, formatRelativeTime, formatRoute, formatWeight } from '../lib/format'
import { LateFlag } from './LateFlag'
import { ServiceLevelTag } from './ServiceLevelTag'
import { StatusBadge } from './StatusBadge'

const HOUR_MS = 60 * 60 * 1000

export interface ShipmentRowProps {
  shipment: Shipment
  isSelected: boolean
  isActive: boolean
  isLate: boolean
  now: number
  /** `extend` is true for a shift-click, which selects a range. */
  onToggleSelect: (id: string, extend: boolean) => void
  onOpen: (id: string) => void
}

function ShipmentRowComponent({
  shipment,
  isSelected,
  isActive,
  isLate,
  now,
  onToggleSelect,
  onOpen,
}: ShipmentRowProps) {
  const hoursLate = (now - Date.parse(shipment.promisedAt)) / HOUR_MS

  const className = [
    'table__row',
    isSelected ? 'table__row--selected' : '',
    isActive ? 'table__row--active' : '',
    isLate ? 'table__row--late' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <tr className={className} aria-selected={isSelected}>
      <td className="table__cell table__cell--select">
        <input
          type="checkbox"
          className="table__checkbox"
          checked={isSelected}
          aria-label={`Select shipment ${shipment.reference}`}
          onChange={(event) => {
            // React synthesises checkbox change from a click, so the native
            // event carries the modifier keys a range selection needs.
            const native = event.nativeEvent
            onToggleSelect(shipment.id, native instanceof MouseEvent && native.shiftKey)
          }}
        />
      </td>

      <td className="table__cell">
        <button
          type="button"
          className="table__reference"
          onClick={() => onOpen(shipment.id)}
          aria-label={`Open details for shipment ${shipment.reference}`}
        >
          {shipment.reference}
        </button>
        {isLate ? <LateFlag hoursLate={hoursLate} /> : null}
      </td>

      <td className="table__cell">
        <span className="table__primary">{shipment.customer}</span>
        <ServiceLevelTag level={shipment.serviceLevel} />
      </td>

      <td className="table__cell table__cell--route">
        {formatRoute(shipment.origin, shipment.destination)}
      </td>

      <td className="table__cell">
        <StatusBadge status={shipment.status} />
      </td>

      <td className="table__cell">{shipment.carrier}</td>

      <td className="table__cell table__cell--numeric">{formatWeight(shipment.weightKg)}</td>

      <td className="table__cell">
        <span className="table__primary">{formatDate(shipment.promisedAt)}</span>
        <span className="table__secondary">{formatRelativeTime(shipment.promisedAt, now)}</span>
      </td>

      <td className="table__cell table__cell--muted">
        {formatRelativeTime(shipment.updatedAt, now)}
      </td>
    </tr>
  )
}

/**
 * Rows are memoized because a table of a hundred of them re-renders on every
 * keystroke in the search box otherwise. All the props are primitives or
 * stable callbacks, so the default shallow comparison is enough.
 */
export const ShipmentRow = memo(ShipmentRowComponent)
