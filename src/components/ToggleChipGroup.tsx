export interface ChipOption<T extends string> {
  value: T
  label: string
  /** Optional count shown after the label, e.g. how many rows match. */
  count?: number
}

export interface ToggleChipGroupProps<T extends string> {
  legend: string
  options: ReadonlyArray<ChipOption<T>>
  selected: readonly T[]
  onToggle: (value: T) => void
}

/**
 * A set of multi-select filter chips.
 *
 * Each chip is a real checkbox with a real label, so selection state is
 * announced, the group is reachable by Tab and toggled with Space without any
 * key handling of our own. The chip appearance is styling on top of that.
 */
export function ToggleChipGroup<T extends string>({
  legend,
  options,
  selected,
  onToggle,
}: ToggleChipGroupProps<T>) {
  const selectedSet = new Set(selected)

  return (
    <fieldset className="chip-group">
      <legend className="field-label">{legend}</legend>
      <div className="chip-group__items">
        {options.map((option) => {
          const isSelected = selectedSet.has(option.value)
          return (
            <label
              key={option.value}
              className={`chip${isSelected ? ' chip--selected' : ''}`}
              data-selected={isSelected}
            >
              <input
                type="checkbox"
                className="visually-hidden"
                checked={isSelected}
                onChange={() => onToggle(option.value)}
              />
              <span className="chip__check" aria-hidden="true">
                {isSelected ? '✓' : ''}
              </span>
              <span className="chip__label">{option.label}</span>
              {option.count === undefined ? null : (
                <span className="chip__count">{option.count}</span>
              )}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
