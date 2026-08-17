import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { createShipmentApi, type ShipmentApiOptions } from '../data/api'
import type { Shipment, ShipmentStatus } from '../domain/types'
import { ShipmentConsole } from './ShipmentConsole'
import { ToastProvider } from './ToastProvider'

const NOW = Date.now()
const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

interface Spec {
  reference: string
  customer: string
  carrier: string
  status: ShipmentStatus
  promisedInHours: number
}

const SPECS: readonly Spec[] = [
  {
    reference: 'MRD-10001',
    customer: 'Northwind Traders',
    carrier: 'Atlas Freight',
    status: 'in_transit',
    promisedInHours: 30,
  },
  {
    reference: 'MRD-10002',
    customer: 'Cobalt Labs',
    carrier: 'Delta Line',
    status: 'held',
    promisedInHours: -6,
  },
  {
    reference: 'MRD-10003',
    customer: 'Ironvale Steel',
    carrier: 'Atlas Freight',
    status: 'booked',
    promisedInHours: 72,
  },
  {
    reference: 'MRD-10004',
    customer: 'Juniper Botanicals',
    carrier: 'Cascade Haulage',
    status: 'in_transit',
    promisedInHours: 96,
  },
  {
    reference: 'MRD-10005',
    customer: 'Keystone Print Co.',
    carrier: 'Delta Line',
    status: 'delivered',
    promisedInHours: -48,
  },
]

function buildShipments(): Shipment[] {
  return SPECS.map((spec, index) => ({
    id: `shp_${spec.reference.toLowerCase().replace('-', '_')}`,
    reference: spec.reference,
    customer: spec.customer,
    carrier: spec.carrier,
    status: spec.status,
    serviceLevel: index % 2 === 0 ? 'standard' : 'expedited',
    origin: { city: 'Rotterdam', region: 'South Holland', countryCode: 'NL' },
    destination: { city: 'Hamburg', region: 'Hamburg', countryCode: 'DE' },
    weightKg: 500 + index * 250,
    declaredValueCents: 1_000_00 + index * 5_000,
    createdAt: new Date(NOW - 10 * DAY).toISOString(),
    updatedAt: new Date(NOW - 2 * DAY).toISOString(),
    promisedAt: new Date(NOW + spec.promisedInHours * HOUR).toISOString(),
    events: [
      {
        id: `${spec.reference}-evt-1`,
        kind: 'created',
        at: new Date(NOW - 10 * DAY).toISOString(),
        note: `Shipment ${spec.reference} opened`,
      },
    ],
  }))
}

function renderConsole(apiOptions: Partial<ShipmentApiOptions> = {}) {
  const api = createShipmentApi({
    shipments: buildShipments(),
    latencyMs: 0,
    now: () => NOW,
    ...apiOptions,
  })

  const user = userEvent.setup()
  render(
    <ToastProvider defaultDurationMs={0}>
      <ShipmentConsole api={api} searchDebounceMs={0} clockIntervalMs={0} />
    </ToastProvider>,
  )

  return { api, user }
}

async function loadedTable() {
  return screen.findByRole('table')
}

function rowReferences(): string[] {
  return screen
    .getAllByRole('button', { name: /^Open details for shipment/ })
    .map((button) => button.textContent ?? '')
}

beforeEach(() => {
  window.localStorage.clear()
})

describe('ShipmentConsole', () => {
  it('loads and lists every shipment', async () => {
    renderConsole()
    await loadedTable()

    expect(rowReferences()).toHaveLength(5)
    expect(screen.getByText('5 shipments match the current filters')).toBeInTheDocument()
  })

  it('narrows the table with a status filter', async () => {
    const { user } = renderConsole()
    await loadedTable()

    await user.click(screen.getByRole('checkbox', { name: /In transit/ }))

    await waitFor(() => {
      expect(rowReferences()).toEqual(['MRD-10001', 'MRD-10004'])
    })
  })

  it('narrows the table with a search term', async () => {
    const { user } = renderConsole()
    await loadedTable()

    await user.type(screen.getByLabelText('Search shipments'), 'cobalt')

    await waitFor(() => {
      expect(rowReferences()).toEqual(['MRD-10002'])
    })
  })

  it('combines a search term with a carrier name', async () => {
    const { user } = renderConsole()
    await loadedTable()

    await user.type(screen.getByLabelText('Search shipments'), 'atlas rotterdam')

    await waitFor(() => {
      expect(rowReferences()).toEqual(['MRD-10001', 'MRD-10003'])
    })
  })

  it('filters down to late shipments that are still in play', async () => {
    const { user } = renderConsole()
    await loadedTable()

    await user.click(screen.getByRole('checkbox', { name: 'Late only' }))

    await waitFor(() => {
      // MRD-10005 is also past its date but has been delivered, so it is not late.
      expect(rowReferences()).toEqual(['MRD-10002'])
    })
  })

  it('offers a way back when a filter matches nothing', async () => {
    const { user } = renderConsole()
    await loadedTable()

    await user.type(screen.getByLabelText('Search shipments'), 'no-such-customer')

    const reset = await screen.findByRole('button', { name: 'Clear all filters' })
    expect(screen.getByText('No shipments match these filters')).toBeInTheDocument()

    await user.click(reset)

    await waitFor(() => {
      expect(rowReferences()).toHaveLength(5)
    })
  })

  it('re-sorts when a column header is activated', async () => {
    const { user } = renderConsole()
    await loadedTable()

    await user.click(screen.getByRole('button', { name: /Reference/ }))
    await waitFor(() => {
      expect(rowReferences()[0]).toBe('MRD-10001')
    })

    await user.click(screen.getByRole('button', { name: /Reference/ }))
    await waitFor(() => {
      expect(rowReferences()[0]).toBe('MRD-10005')
    })
    expect(screen.getByRole('columnheader', { name: /Reference/ })).toHaveAttribute(
      'aria-sort',
      'descending',
    )
  })

  it('keeps a selection when a filter hides the selected rows', async () => {
    const { user } = renderConsole()
    await loadedTable()

    await user.click(screen.getByRole('checkbox', { name: 'Select shipment MRD-10002' }))
    const bulkBar = screen.getByRole('region', { name: 'Bulk actions' })
    expect(within(bulkBar).getByRole('status')).toHaveTextContent('1 shipment selected')

    // Filter the selected row out of view.
    await user.click(screen.getByRole('checkbox', { name: /In transit/ }))

    await waitFor(() => {
      expect(rowReferences()).toEqual(['MRD-10001', 'MRD-10004'])
    })
    expect(within(bulkBar).getByRole('status')).toHaveTextContent(
      '1 not shown under the current filters',
    )

    // Widen it again and the row is still selected.
    await user.click(screen.getByRole('checkbox', { name: /In transit/ }))

    await waitFor(() => {
      expect(screen.getByRole('checkbox', { name: 'Select shipment MRD-10002' })).toBeChecked()
    })
  })

  it('applies a bulk status change and confirms it', async () => {
    const { user } = renderConsole()
    await loadedTable()

    await user.click(screen.getByRole('checkbox', { name: 'Select shipment MRD-10001' }))
    await user.click(screen.getByRole('checkbox', { name: 'Select shipment MRD-10003' }))

    await user.selectOptions(screen.getByLabelText('Set status to'), 'delivered')
    await user.click(screen.getByRole('button', { name: 'Apply' }))

    await waitFor(() => {
      expect(screen.getByRole('status', { name: 'Notifications' })).toHaveTextContent(
        '2 shipments moved to Delivered',
      )
    })

    const row = screen.getByRole('checkbox', { name: 'Select shipment MRD-10001' }).closest('tr')
    expect(row).not.toBeNull()
    if (row) expect(within(row).getByText('Delivered')).toBeInTheDocument()
  })

  it('rolls a rejected bulk change back and reports it', async () => {
    const { user } = renderConsole({ failureRate: 1, random: () => 0 })
    await loadedTable()

    const targetRow = () =>
      screen.getByRole('checkbox', { name: 'Select shipment MRD-10001' }).closest('tr')

    const before = targetRow()
    expect(before).not.toBeNull()
    if (before) expect(within(before).getByText('In transit')).toBeInTheDocument()

    await user.click(screen.getByRole('checkbox', { name: 'Select shipment MRD-10001' }))
    await user.selectOptions(screen.getByLabelText('Set status to'), 'cancelled')
    await user.click(screen.getByRole('button', { name: 'Apply' }))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('The status change was not saved')
    })

    const after = targetRow()
    expect(after).not.toBeNull()
    if (after) expect(within(after).getByText('In transit')).toBeInTheDocument()
  })

  it('opens a shipment, updates it from the drawer, and restores focus on close', async () => {
    const { user } = renderConsole()
    await loadedTable()

    const trigger = screen.getByRole('button', { name: 'Open details for shipment MRD-10002' })
    await user.click(trigger)

    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveAccessibleName('MRD-10002')

    await user.selectOptions(within(dialog).getByLabelText('Move to status'), 'in_transit')
    await user.click(within(dialog).getByRole('button', { name: 'Update' }))

    await waitFor(() => {
      expect(screen.getByRole('status', { name: 'Notifications' })).toHaveTextContent(
        '1 shipment moved to In transit',
      )
    })

    await user.keyboard('{Escape}')

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: 'Open details for shipment MRD-10002' })).toHaveFocus()
  })

  it('pages the table and reports the visible range', async () => {
    const { user } = renderConsole()
    await loadedTable()

    await user.selectOptions(screen.getByLabelText('Rows per page'), '10')
    expect(rowReferences()).toHaveLength(5)

    const pagination = screen.getByRole('navigation', { name: 'Table pages' })
    expect(within(pagination).getByRole('status')).toHaveTextContent('Showing 1–5 of 5')
    expect(within(pagination).getByRole('button', { name: 'Next' })).toBeDisabled()
  })

  it('focuses the search box from the / shortcut', async () => {
    const { user } = renderConsole()
    await loadedTable()

    await user.click(screen.getByRole('table'))
    await user.keyboard('/')

    expect(screen.getByLabelText('Search shipments')).toHaveFocus()
  })
})
