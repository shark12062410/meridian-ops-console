import { useId, useState } from 'react'
import { ASSIGNABLE_STATUSES, STATUS_LABELS } from '../domain/labels'
import type { ShipmentStatus } from '../domain/types'
import { pluralize } from '../lib/format'

export interface BulkActionBarProps {
  selectedCount: number
  /** How many of the selected rows are hidden by the current filters. */
  hiddenSelectedCount: number
  isApplying: boolean
  onApplyStatus: (status: ShipmentStatus) => void
  onClearSelection: () => void
}

/**
 * The action strip that appears once rows are selected.
 *
 * The count is announced politely rather than shouted, and the bar states how
 * many of the selected rows are currently filtered out — otherwise an operator
 * can act on more shipments than the table is showing them.
 */
export function BulkActionBar({
  selectedCount,
  hiddenSelectedCount,
  isApplying,
  onApplyStatus,
  onClearSelection,
}: BulkActionBarProps) {
  const selectId = useId()
  const [status, setStatus] = useState<ShipmentStatus | ''>('')

  if (selectedCount === 0) return null

  const canApply = status !== '' && !isApplying

  return (
    <section className="bulk-bar" aria-label="Bulk actions">
      <p className="bulk-bar__count" role="status">
        <strong>{pluralize(selectedCount, 'shipment')}</strong> selected
        {hiddenSelectedCount > 0 ? (
          <span className="bulk-bar__hidden">
            {' '}
            ({hiddenSelectedCount} not shown under the current filters)
          </span>
        ) : null}
      </p>

      <div className="bulk-bar__actions">
        <label className="bulk-bar__label" htmlFor={selectId}>
          Set status to
        </label>
        <select
          id={selectId}
          className="select"
          value={status}
          disabled={isApplying}
          onChange={(event) => setStatus(event.target.value as ShipmentStatus | '')}
        >
          <option value="">Choose a status…</option>
          {ASSIGNABLE_STATUSES.map((option) => (
            <option key={option} value={option}>
              {STATUS_LABELS[option]}
            </option>
          ))}
        </select>

        <button
          type="button"
          className="button button--primary"
          disabled={!canApply}
          onClick={() => {
            if (status === '') return
            onApplyStatus(status)
            setStatus('')
          }}
        >
          {isApplying ? 'Applying…' : 'Apply'}
        </button>

        <button
          type="button"
          className="button button--ghost"
          onClick={onClearSelection}
          disabled={isApplying}
        >
          Clear selection
        </button>
      </div>
    </section>
  )
}
