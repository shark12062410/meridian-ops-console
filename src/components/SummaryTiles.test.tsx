import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Shipment } from '../domain/types'
import { createShipments } from '../data/seed'
import { summarize } from '../lib/summary'
import { SummaryTiles } from './SummaryTiles'

const NOW = Date.parse('2024-06-12T09:00:00.000Z')
const HOUR = 60 * 60 * 1000

function shipment(overrides: Partial<Shipment>): Shipment {
  const base = createShipments({ count: 1, seed: 12, now: NOW })[0]
  if (!base) throw new Error('fixture set is empty')
  return { ...base, events: [], ...overrides }
}

function renderSummary(shipments: Shipment[], isBusy = false) {
  return render(<SummaryTiles summary={summarize(shipments, NOW)} isBusy={isBusy} />)
}

describe('SummaryTiles', () => {
  it('exposes the strip as a labelled region', () => {
    renderSummary([])
    expect(screen.getByRole('region', { name: 'Summary' })).toBeInTheDocument()
  })

  it('renders a term and a value for every tile', () => {
    renderSummary([shipment({ status: 'in_transit' })])

    expect(screen.getByText('Shipments')).toBeInTheDocument()
    expect(screen.getByText('In transit')).toBeInTheDocument()
    expect(screen.getByText('Late')).toBeInTheDocument()
    expect(screen.getByText('Due within 24h')).toBeInTheDocument()
    expect(screen.getByText('On-time rate')).toBeInTheDocument()
    expect(screen.getByText('Total weight')).toBeInTheDocument()
  })

  it('says nothing has been delivered rather than showing 0%', () => {
    renderSummary([shipment({ status: 'booked' })])

    expect(screen.getByText('—')).toBeInTheDocument()
    expect(screen.getByText('nothing delivered yet')).toBeInTheDocument()
  })

  it('counts late shipments', () => {
    renderSummary([
      shipment({ status: 'in_transit', promisedAt: new Date(NOW - 3 * HOUR).toISOString() }),
      shipment({ status: 'in_transit', promisedAt: new Date(NOW - 9 * HOUR).toISOString() }),
      shipment({ status: 'booked', promisedAt: new Date(NOW + 200 * HOUR).toISOString() }),
    ])

    const lateTile = screen.getByText('Late').closest('.summary-tile')
    expect(lateTile).not.toBeNull()
    expect(lateTile?.textContent).toContain('2')
  })

  it('marks the tile strip busy while refreshing', () => {
    const { container } = renderSummary([], true)
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull()
  })

  it('formats a total weight in tonnes', () => {
    renderSummary([shipment({ weightKg: 1500 }), shipment({ weightKg: 2500 })])
    expect(screen.getByText('4.0 t')).toBeInTheDocument()
  })
})
