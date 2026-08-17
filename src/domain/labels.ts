import type { ServiceLevel, ShipmentEventKind, ShipmentStatus } from './types'

/** The event a status change writes to the shipment timeline. */
export const STATUS_EVENT_KIND: Record<ShipmentStatus, ShipmentEventKind> = {
  draft: 'note',
  booked: 'booked',
  in_transit: 'picked_up',
  held: 'held',
  delivered: 'delivered',
  cancelled: 'cancelled',
}

export const STATUS_LABELS: Record<ShipmentStatus, string> = {
  draft: 'Draft',
  booked: 'Booked',
  in_transit: 'In transit',
  held: 'Held',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

/**
 * A short glyph shown next to every status label so the badge never relies on
 * colour alone to communicate state.
 */
export const STATUS_GLYPHS: Record<ShipmentStatus, string> = {
  draft: '◻',
  booked: '◧',
  in_transit: '→',
  held: '‖',
  delivered: '✓',
  cancelled: '✕',
}

export const SERVICE_LEVEL_LABELS: Record<ServiceLevel, string> = {
  standard: 'Standard',
  expedited: 'Expedited',
  critical: 'Critical',
}

export const EVENT_LABELS: Record<ShipmentEventKind, string> = {
  created: 'Record created',
  booked: 'Booked with carrier',
  picked_up: 'Picked up',
  scanned: 'Scanned at facility',
  held: 'Placed on hold',
  released: 'Released from hold',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  note: 'Note added',
}

/** Statuses an operator may move a shipment into from the console. */
export const ASSIGNABLE_STATUSES: ShipmentStatus[] = [
  'booked',
  'in_transit',
  'held',
  'delivered',
  'cancelled',
]

/** Statuses that mean the shipment is finished and no longer actionable. */
export const TERMINAL_STATUSES: ReadonlySet<ShipmentStatus> = new Set<ShipmentStatus>([
  'delivered',
  'cancelled',
])

export function isTerminal(status: ShipmentStatus): boolean {
  return TERMINAL_STATUSES.has(status)
}
