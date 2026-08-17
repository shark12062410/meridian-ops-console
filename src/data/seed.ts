import type {
  Place,
  ServiceLevel,
  Shipment,
  ShipmentEvent,
  ShipmentEventKind,
  ShipmentStatus,
} from '../domain/types'
import { createRng, pickOne, randomInt, type Rng } from '../lib/random'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const CUSTOMERS = [
  'Northwind Traders',
  'Ashcroft Manufacturing',
  'Belmont Grocers',
  'Cobalt Labs',
  'Dunbar Textiles',
  'Everline Pharma',
  'Fairhaven Foods',
  'Granite Peak Outfitters',
  'Halcyon Robotics',
  'Ironvale Steel',
  'Juniper Botanicals',
  'Keystone Print Co.',
  'Lakeshore Beverages',
  'Meridian Instruments',
] as const

const CARRIERS = [
  'Atlas Freight',
  'Blue Ridge Logistics',
  'Cascade Haulage',
  'Delta Line',
  'Estuary Air',
  'Foxglove Express',
] as const

const PLACES: readonly Place[] = [
  { city: 'Rotterdam', region: 'South Holland', countryCode: 'NL' },
  { city: 'Hamburg', region: 'Hamburg', countryCode: 'DE' },
  { city: 'Antwerp', region: 'Flanders', countryCode: 'BE' },
  { city: 'Felixstowe', region: 'Suffolk', countryCode: 'GB' },
  { city: 'Le Havre', region: 'Normandy', countryCode: 'FR' },
  { city: 'Gdańsk', region: 'Pomerania', countryCode: 'PL' },
  { city: 'Valencia', region: 'Valencia', countryCode: 'ES' },
  { city: 'Genoa', region: 'Liguria', countryCode: 'IT' },
  { city: 'Gothenburg', region: 'Västra Götaland', countryCode: 'SE' },
  { city: 'Dublin', region: 'Leinster', countryCode: 'IE' },
  { city: 'Newark', region: 'New Jersey', countryCode: 'US' },
  { city: 'Savannah', region: 'Georgia', countryCode: 'US' },
  { city: 'Montréal', region: 'Quebec', countryCode: 'CA' },
]

const NOTE_FRAGMENTS = [
  'Customs paperwork verified',
  'Pallet count reconciled at gate',
  'Driver confirmed dock appointment',
  'Temperature log within tolerance',
  'Seal intact on arrival scan',
  'Recipient contacted for delivery window',
] as const

/** Relative frequency of each status in generated data. */
const STATUS_WEIGHTS: ReadonlyArray<readonly [ShipmentStatus, number]> = [
  ['draft', 8],
  ['booked', 20],
  ['in_transit', 34],
  ['held', 10],
  ['delivered', 23],
  ['cancelled', 5],
]

const SERVICE_LEVEL_WEIGHTS: ReadonlyArray<readonly [ServiceLevel, number]> = [
  ['standard', 58],
  ['expedited', 30],
  ['critical', 12],
]

/** Hours of transit time promised for each service level. */
const PROMISE_WINDOW_HOURS: Record<ServiceLevel, [number, number]> = {
  standard: [96, 240],
  expedited: [36, 96],
  critical: [12, 36],
}

function weightedPick<T>(rng: Rng, weights: ReadonlyArray<readonly [T, number]>): T {
  const total = weights.reduce((sum, [, weight]) => sum + weight, 0)
  let threshold = rng() * total
  for (const [value, weight] of weights) {
    threshold -= weight
    if (threshold <= 0) return value
  }
  const last = weights[weights.length - 1]
  if (!last) throw new RangeError('weightedPick: no weights supplied')
  return last[0]
}

function pickRoute(rng: Rng): { origin: Place; destination: Place } {
  const origin = pickOne(rng, PLACES)
  let destination = pickOne(rng, PLACES)
  // A shipment from a city to itself is not interesting; nudge it along.
  let guard = 0
  while (destination.city === origin.city && guard < 10) {
    destination = pickOne(rng, PLACES)
    guard += 1
  }
  return { origin, destination }
}

export interface SeedOptions {
  /** How many shipments to generate. Defaults to 120. */
  count?: number
  /** PRNG seed. The same seed always yields the same records. */
  seed?: number
  /** Epoch milliseconds treated as "now" when spacing timestamps. */
  now?: number
}

interface EventBuilder {
  push: (kind: ShipmentEventKind, note: string, advanceMs: number) => void
  cursor: () => number
  events: ShipmentEvent[]
}

function createEventBuilder(reference: string, startedAt: number): EventBuilder {
  const events: ShipmentEvent[] = []
  let cursor = startedAt
  return {
    events,
    cursor: () => cursor,
    push(kind, note, advanceMs) {
      cursor += advanceMs
      events.push({
        id: `${reference}-evt-${events.length + 1}`,
        kind,
        at: new Date(cursor).toISOString(),
        note,
      })
    },
  }
}

function buildEvents(
  rng: Rng,
  reference: string,
  status: ShipmentStatus,
  createdAt: number,
  carrier: string,
  destination: Place,
): ShipmentEvent[] {
  const builder = createEventBuilder(reference, createdAt)
  builder.push('created', `Shipment ${reference} opened`, 0)

  if (status === 'draft') {
    return builder.events
  }

  if (status === 'cancelled') {
    builder.push('cancelled', 'Cancelled at customer request', randomInt(rng, 2, 30) * HOUR)
    return builder.events
  }

  builder.push('booked', `Tendered to ${carrier}`, randomInt(rng, 1, 12) * HOUR)

  if (status === 'booked') {
    return builder.events
  }

  builder.push('picked_up', 'Collected from origin dock', randomInt(rng, 4, 20) * HOUR)

  const scanCount = randomInt(rng, 1, 3)
  for (let i = 0; i < scanCount; i += 1) {
    builder.push('scanned', pickOne(rng, NOTE_FRAGMENTS), randomInt(rng, 3, 18) * HOUR)
  }

  if (status === 'held') {
    builder.push('held', 'Held pending customs documentation', randomInt(rng, 1, 10) * HOUR)
    return builder.events
  }

  if (status === 'delivered') {
    builder.push('delivered', `Delivered in ${destination.city}`, randomInt(rng, 2, 24) * HOUR)
  }

  return builder.events
}

/**
 * Generates a deterministic set of shipments.
 *
 * The same `(count, seed, now)` triple always produces byte-identical records,
 * which is what lets tests assert against specific references.
 */
export function createShipments(options: SeedOptions = {}): Shipment[] {
  const { count = 120, seed = 20240612, now = Date.now() } = options
  const rng = createRng(seed)
  const shipments: Shipment[] = []

  for (let index = 0; index < count; index += 1) {
    const reference = `MRD-${10_000 + index}`
    const status = weightedPick(rng, STATUS_WEIGHTS)
    const serviceLevel = weightedPick(rng, SERVICE_LEVEL_WEIGHTS)
    const carrier = pickOne(rng, CARRIERS)
    const customer = pickOne(rng, CUSTOMERS)
    const { origin, destination } = pickRoute(rng)

    const createdAt = now - randomInt(rng, 1, 45) * DAY - randomInt(rng, 0, 23) * HOUR
    const [minLead, maxLead] = PROMISE_WINDOW_HOURS[serviceLevel]
    const promisedAt = createdAt + randomInt(rng, minLead, maxLead) * HOUR

    const events = buildEvents(rng, reference, status, createdAt, carrier, destination)
    const lastEvent = events[events.length - 1]
    const updatedAt = lastEvent ? Date.parse(lastEvent.at) : createdAt

    shipments.push({
      id: `shp_${reference.toLowerCase().replace('-', '_')}`,
      reference,
      customer,
      carrier,
      status,
      serviceLevel,
      origin,
      destination,
      weightKg: randomInt(rng, 45, 24_000),
      declaredValueCents: randomInt(rng, 120, 480_000) * 100,
      createdAt: new Date(createdAt).toISOString(),
      updatedAt: new Date(Math.min(updatedAt, now)).toISOString(),
      promisedAt: new Date(promisedAt).toISOString(),
      events,
    })
  }

  return shipments
}
