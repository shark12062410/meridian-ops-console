import { isTerminal } from '../domain/labels'
import { SHIPMENT_STATUSES, type Shipment, type ShipmentStatus } from '../domain/types'
import { isLate } from './query'

const AT_RISK_WINDOW_MS = 24 * 60 * 60 * 1000

export interface ShipmentSummary {
  total: number
  byStatus: Record<ShipmentStatus, number>
  /** Still in play and already past the promised date. */
  late: number
  /** Still in play and due inside the next 24 hours. */
  atRisk: number
  totalWeightKg: number
  declaredValueCents: number
  /**
   * Share of delivered shipments that landed on or before their promised date,
   * as a fraction in `[0, 1]`. `null` when nothing has been delivered yet — an
   * empty sample is not the same as a 0% success rate.
   */
  onTimeRate: number | null
}

function emptyStatusCounts(): Record<ShipmentStatus, number> {
  return SHIPMENT_STATUSES.reduce(
    (counts, status) => {
      counts[status] = 0
      return counts
    },
    {} as Record<ShipmentStatus, number>,
  )
}

function deliveredAt(shipment: Shipment): number | null {
  for (let i = shipment.events.length - 1; i >= 0; i -= 1) {
    const event = shipment.events[i]
    if (event?.kind === 'delivered') {
      const at = Date.parse(event.at)
      return Number.isNaN(at) ? null : at
    }
  }
  return null
}

/**
 * Rolls a shipment collection up into the numbers shown in the summary tiles.
 *
 * This is a pure fold over the list so the console can derive it during render
 * rather than mirroring it into state that can drift.
 */
export function summarize(
  shipments: readonly Shipment[],
  now: number = Date.now(),
): ShipmentSummary {
  const byStatus = emptyStatusCounts()
  let late = 0
  let atRisk = 0
  let totalWeightKg = 0
  let declaredValueCents = 0
  let deliveredCount = 0
  let deliveredOnTime = 0

  for (const shipment of shipments) {
    byStatus[shipment.status] += 1
    totalWeightKg += shipment.weightKg
    declaredValueCents += shipment.declaredValueCents

    if (isLate(shipment, now)) {
      late += 1
    } else if (!isTerminal(shipment.status)) {
      const promisedAt = Date.parse(shipment.promisedAt)
      if (Number.isFinite(promisedAt) && promisedAt - now <= AT_RISK_WINDOW_MS) {
        atRisk += 1
      }
    }

    if (shipment.status === 'delivered') {
      deliveredCount += 1
      const landed = deliveredAt(shipment)
      const promisedAt = Date.parse(shipment.promisedAt)
      if (landed !== null && Number.isFinite(promisedAt) && landed <= promisedAt) {
        deliveredOnTime += 1
      }
    }
  }

  return {
    total: shipments.length,
    byStatus,
    late,
    atRisk,
    totalWeightKg,
    declaredValueCents,
    onTimeRate: deliveredCount === 0 ? null : deliveredOnTime / deliveredCount,
  }
}

/** `0.8421` → `84%`. Returns an em dash when there is nothing to report. */
export function formatRate(rate: number | null): string {
  if (rate === null) return '—'
  return `${Math.round(rate * 100)}%`
}
