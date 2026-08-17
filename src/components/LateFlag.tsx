export interface LateFlagProps {
  /** Hours past the promised date. Rendered as context in the tooltip text. */
  hoursLate: number
}

/**
 * Marks an overdue shipment.
 *
 * Rows also get a left border in the table, but a border alone would be a
 * colour-only cue, so the word "Late" is always present in the accessible name.
 */
export function LateFlag({ hoursLate }: LateFlagProps) {
  const rounded = Math.max(1, Math.round(hoursLate))
  const detail = rounded === 1 ? '1 hour past promise' : `${rounded} hours past promise`

  return (
    <span className="late-flag" title={detail}>
      <span className="late-flag__glyph" aria-hidden="true">
        !
      </span>
      Late
      <span className="visually-hidden"> — {detail}</span>
    </span>
  )
}
