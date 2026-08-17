import { STATUS_GLYPHS, STATUS_LABELS } from '../domain/labels'
import type { ShipmentStatus } from '../domain/types'

export interface StatusBadgeProps {
  status: ShipmentStatus
}

/**
 * A shipment status pill.
 *
 * The glyph is decorative but the label is always rendered as text, so the
 * status is legible without colour vision and to a screen reader alike.
 */
export function StatusBadge({ status }: StatusBadgeProps) {
  return (
    <span className={`badge badge--${status}`}>
      <span className="badge__glyph" aria-hidden="true">
        {STATUS_GLYPHS[status]}
      </span>
      {STATUS_LABELS[status]}
    </span>
  )
}
