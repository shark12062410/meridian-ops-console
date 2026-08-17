import { useId, type RefObject } from 'react'
import { SERVICE_LEVEL_LABELS, STATUS_LABELS } from '../domain/labels'
import {
  SERVICE_LEVELS,
  SHIPMENT_STATUSES,
  type ServiceLevel,
  type ShipmentStatus,
} from '../domain/types'
import { SearchField } from './SearchField'
import { ToggleChipGroup, type ChipOption } from './ToggleChipGroup'

const STATUS_OPTIONS: ReadonlyArray<ChipOption<ShipmentStatus>> = SHIPMENT_STATUSES.map(
  (status) => ({ value: status, label: STATUS_LABELS[status] }),
)

const SERVICE_LEVEL_OPTIONS: ReadonlyArray<ChipOption<ServiceLevel>> = SERVICE_LEVELS.map(
  (level) => ({ value: level, label: SERVICE_LEVEL_LABELS[level] }),
)

export interface FilterBarProps {
  search: string
  onSearchChange: (value: string) => void
  statuses: readonly ShipmentStatus[]
  onToggleStatus: (status: ShipmentStatus) => void
  serviceLevels: readonly ServiceLevel[]
  onToggleServiceLevel: (level: ServiceLevel) => void
  lateOnly: boolean
  onLateOnlyChange: (lateOnly: boolean) => void
  onReset: () => void
  hasActiveFilters: boolean
  searchInputRef?: RefObject<HTMLInputElement | null>
}

export function FilterBar({
  search,
  onSearchChange,
  statuses,
  onToggleStatus,
  serviceLevels,
  onToggleServiceLevel,
  lateOnly,
  onLateOnlyChange,
  onReset,
  hasActiveFilters,
  searchInputRef,
}: FilterBarProps) {
  const lateToggleId = useId()

  return (
    <section className="filter-bar" aria-label="Filters">
      <div className="filter-bar__row">
        <SearchField
          value={search}
          onChange={onSearchChange}
          {...(searchInputRef ? { inputRef: searchInputRef } : {})}
        />

        <ToggleChipGroup
          legend="Status"
          options={STATUS_OPTIONS}
          selected={statuses}
          onToggle={onToggleStatus}
        />

        <ToggleChipGroup
          legend="Service level"
          options={SERVICE_LEVEL_OPTIONS}
          selected={serviceLevels}
          onToggle={onToggleServiceLevel}
        />

        <div className="filter-bar__aside">
          <div className="switch">
            <input
              id={lateToggleId}
              type="checkbox"
              className="switch__input"
              checked={lateOnly}
              onChange={(event) => onLateOnlyChange(event.target.checked)}
            />
            <label className="switch__label" htmlFor={lateToggleId}>
              Late only
            </label>
          </div>

          <button
            type="button"
            className="button button--ghost"
            onClick={onReset}
            disabled={!hasActiveFilters}
          >
            Reset filters
          </button>
        </div>
      </div>
    </section>
  )
}
