import { isTerminal } from '../domain/labels'
import {
  SHIPMENT_STATUSES,
  type Shipment,
  type ShipmentQuery,
  type SortSpec,
} from '../domain/types'

export const DEFAULT_SORT: SortSpec = { field: 'promisedAt', direction: 'asc' }

export const EMPTY_QUERY: ShipmentQuery = {
  search: '',
  statuses: [],
  serviceLevels: [],
  lateOnly: false,
  sort: DEFAULT_SORT,
}

/** Unicode combining diacritical marks, left behind by an NFD decomposition. */
const COMBINING_MARKS = new RegExp('[\\u0300-\\u036f]', 'g')

/**
 * Lower-cases and strips diacritics so that searching for `gdansk` finds
 * `Gdańsk` and `montreal` finds `Montréal`.
 */
export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(COMBINING_MARKS, '')
    .toLowerCase()
    .trim()
}

/** The concatenated haystack a free-text search runs against. */
export function searchIndexOf(shipment: Shipment): string {
  return normalizeText(
    [
      shipment.reference,
      shipment.customer,
      shipment.carrier,
      shipment.origin.city,
      shipment.origin.region,
      shipment.origin.countryCode,
      shipment.destination.city,
      shipment.destination.region,
      shipment.destination.countryCode,
    ].join(' '),
  )
}

/**
 * Every whitespace-separated term must appear somewhere in the record, which
 * lets an operator narrow with `atlas rotterdam` rather than guessing at field
 * order.
 */
export function matchesSearch(shipment: Shipment, search: string): boolean {
  const terms = normalizeText(search).split(/\s+/).filter(Boolean)
  if (terms.length === 0) return true

  const haystack = searchIndexOf(shipment)
  return terms.every((term) => haystack.includes(term))
}

/** A shipment is late when it is still in play and its promised date has passed. */
export function isLate(shipment: Shipment, now: number = Date.now()): boolean {
  if (isTerminal(shipment.status)) return false
  const promisedAt = Date.parse(shipment.promisedAt)
  return Number.isFinite(promisedAt) && promisedAt < now
}

export function filterShipments(
  shipments: readonly Shipment[],
  query: ShipmentQuery,
  now: number = Date.now(),
): Shipment[] {
  const statuses = new Set(query.statuses)
  const serviceLevels = new Set(query.serviceLevels)

  return shipments.filter((shipment) => {
    if (statuses.size > 0 && !statuses.has(shipment.status)) return false
    if (serviceLevels.size > 0 && !serviceLevels.has(shipment.serviceLevel)) return false
    if (query.lateOnly && !isLate(shipment, now)) return false
    return matchesSearch(shipment, query.search)
  })
}

/** Workflow order, so sorting by status reads as a pipeline rather than an alphabet. */
const STATUS_RANK = new Map(SHIPMENT_STATUSES.map((status, index) => [status, index]))

function compareBy(a: Shipment, b: Shipment, spec: SortSpec): number {
  switch (spec.field) {
    case 'reference':
      return a.reference.localeCompare(b.reference)
    case 'customer':
      return a.customer.localeCompare(b.customer)
    case 'carrier':
      return a.carrier.localeCompare(b.carrier)
    case 'status':
      return (STATUS_RANK.get(a.status) ?? 0) - (STATUS_RANK.get(b.status) ?? 0)
    case 'weightKg':
      return a.weightKg - b.weightKg
    case 'promisedAt':
      return Date.parse(a.promisedAt) - Date.parse(b.promisedAt)
    case 'updatedAt':
      return Date.parse(a.updatedAt) - Date.parse(b.updatedAt)
  }
}

/** Returns a new array; the input is never mutated. */
export function sortShipments(shipments: readonly Shipment[], spec: SortSpec): Shipment[] {
  const direction = spec.direction === 'desc' ? -1 : 1
  return shipments.slice().sort((a, b) => {
    const primary = compareBy(a, b, spec)
    // Reference is unique, so falling back to it keeps the order total and
    // stable no matter which field ties.
    return primary !== 0 ? primary * direction : a.reference.localeCompare(b.reference)
  })
}

export function applyQuery(
  shipments: readonly Shipment[],
  query: ShipmentQuery,
  now: number = Date.now(),
): Shipment[] {
  return sortShipments(filterShipments(shipments, query, now), query.sort)
}

/** Toggles a value in and out of a filter list without mutating the original. */
export function toggleInList<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
}

export function isQueryActive(query: ShipmentQuery): boolean {
  return (
    query.search.trim().length > 0 ||
    query.statuses.length > 0 ||
    query.serviceLevels.length > 0 ||
    query.lateOnly
  )
}
