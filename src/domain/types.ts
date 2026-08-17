/**
 * Core domain types for the Meridian operations console.
 *
 * A shipment moves through a small state machine, accumulating events along the
 * way. Everything the console renders is derived from these records.
 */

export const SHIPMENT_STATUSES = [
  'draft',
  'booked',
  'in_transit',
  'held',
  'delivered',
  'cancelled',
] as const

export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number]

export const SERVICE_LEVELS = ['standard', 'expedited', 'critical'] as const

export type ServiceLevel = (typeof SERVICE_LEVELS)[number]

export interface Place {
  city: string
  region: string
  /** ISO 3166-1 alpha-2 country code. */
  countryCode: string
}

export type ShipmentEventKind =
  | 'created'
  | 'booked'
  | 'picked_up'
  | 'scanned'
  | 'held'
  | 'released'
  | 'delivered'
  | 'cancelled'
  | 'note'

export interface ShipmentEvent {
  id: string
  kind: ShipmentEventKind
  /** ISO 8601 timestamp. */
  at: string
  note: string
}

export interface Shipment {
  id: string
  /** Human-facing reference, e.g. `MRD-10428`. */
  reference: string
  customer: string
  carrier: string
  status: ShipmentStatus
  serviceLevel: ServiceLevel
  origin: Place
  destination: Place
  weightKg: number
  /** Declared value in minor units to avoid float drift. */
  declaredValueCents: number
  /** ISO 8601 timestamp the shipment record was opened. */
  createdAt: string
  /** ISO 8601 timestamp the shipment was last touched. */
  updatedAt: string
  /** ISO 8601 timestamp the shipment is contractually due. */
  promisedAt: string
  events: ShipmentEvent[]
}

/** Fields the shipment table can be ordered by. */
export const SORT_FIELDS = [
  'reference',
  'customer',
  'status',
  'carrier',
  'weightKg',
  'promisedAt',
  'updatedAt',
] as const

export type SortField = (typeof SORT_FIELDS)[number]

export type SortDirection = 'asc' | 'desc'

export interface SortSpec {
  field: SortField
  direction: SortDirection
}

export interface ShipmentQuery {
  /** Free-text match against reference, customer, carrier and route. */
  search: string
  /** Empty set means "no status constraint". */
  statuses: ShipmentStatus[]
  serviceLevels: ServiceLevel[]
  /** When true, only shipments already past their promised date. */
  lateOnly: boolean
  sort: SortSpec
}

/** The subset of a shipment an operator is allowed to edit from the console. */
export interface ShipmentPatch {
  status?: ShipmentStatus
  carrier?: string
  serviceLevel?: ServiceLevel
}
