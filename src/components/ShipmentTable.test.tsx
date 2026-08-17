import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useMemo, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { createShipments } from '../data/seed'
import type { Shipment, SortField, SortSpec } from '../domain/types'
import { useSelection } from '../hooks/useSelection'
import { ShipmentTable } from './ShipmentTable'

const NOW = Date.parse('2024-06-12T09:00:00.000Z')

function fixtures(count = 5): Shipment[] {
  return createShipments({ count, seed: 606, now: NOW }).map((shipment, index) => ({
    ...shipment,
    reference: `MRD-9000${index}`,
    customer: `Customer ${index}`,
    status: 'in_transit',
    promisedAt: new Date(NOW + (index + 1) * 24 * 60 * 60 * 1000).toISOString(),
  }))
}

interface HarnessProps {
  shipments?: Shipment[]
  onSortChange?: (field: SortField) => void
  onOpen?: (id: string) => void
  sort?: SortSpec
}

function Harness({
  shipments = fixtures(),
  onSortChange = vi.fn(),
  onOpen = vi.fn(),
  sort = { field: 'promisedAt', direction: 'asc' },
}: HarnessProps) {
  const orderedIds = useMemo(() => shipments.map((s) => s.id), [shipments])
  const selection = useSelection(orderedIds)
  const [activeShipmentId] = useState<string | null>(null)

  return (
    <div>
      <p data-testid="selected-count">{selection.selectedCount}</p>
      <ShipmentTable
        shipments={shipments}
        selection={selection}
        sort={sort}
        onSortChange={onSortChange}
        onOpen={onOpen}
        activeShipmentId={activeShipmentId}
        now={NOW}
      />
    </div>
  )
}

describe('ShipmentTable', () => {
  it('renders one row per shipment', () => {
    render(<Harness />)
    // 5 shipment rows plus the header row.
    expect(screen.getAllByRole('row')).toHaveLength(6)
  })

  it('describes itself with a caption', () => {
    render(<Harness />)
    expect(screen.getByRole('table')).toHaveAccessibleName(/5 shipments matching/)
  })

  it('exposes sortable columns as buttons', () => {
    render(<Harness />)
    expect(screen.getByRole('button', { name: /Reference/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Weight/ })).toBeInTheDocument()
  })

  it('marks the sorted column with aria-sort and leaves the others alone', () => {
    render(<Harness sort={{ field: 'promisedAt', direction: 'asc' }} />)

    expect(screen.getByRole('columnheader', { name: /Promised/ })).toHaveAttribute(
      'aria-sort',
      'ascending',
    )
    expect(screen.getByRole('columnheader', { name: /Customer/ })).toHaveAttribute(
      'aria-sort',
      'none',
    )
  })

  it('reflects a descending sort', () => {
    render(<Harness sort={{ field: 'weightKg', direction: 'desc' }} />)
    expect(screen.getByRole('columnheader', { name: /Weight/ })).toHaveAttribute(
      'aria-sort',
      'descending',
    )
  })

  it('gives the unsortable route column no aria-sort at all', () => {
    render(<Harness />)
    expect(screen.getByRole('columnheader', { name: 'Route' })).not.toHaveAttribute('aria-sort')
  })

  it('requests a sort when a header is activated', async () => {
    const user = userEvent.setup()
    const onSortChange = vi.fn()
    render(<Harness onSortChange={onSortChange} />)

    await user.click(screen.getByRole('button', { name: /Customer/ }))

    expect(onSortChange).toHaveBeenCalledWith('customer')
  })

  it('sorts from the keyboard', async () => {
    const user = userEvent.setup()
    const onSortChange = vi.fn()
    render(<Harness onSortChange={onSortChange} />)

    screen.getByRole('button', { name: /Carrier/ }).focus()
    await user.keyboard('{Enter}')

    expect(onSortChange).toHaveBeenCalledWith('carrier')
  })

  it('labels every row checkbox with its reference', () => {
    render(<Harness />)
    expect(screen.getByRole('checkbox', { name: 'Select shipment MRD-90000' })).toBeInTheDocument()
  })

  it('selects a single row', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.click(screen.getByRole('checkbox', { name: 'Select shipment MRD-90001' }))

    expect(screen.getByTestId('selected-count')).toHaveTextContent('1')
  })

  it('selects every visible row from the header checkbox', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.click(screen.getByRole('checkbox', { name: 'Select all shipments on this page' }))

    expect(screen.getByTestId('selected-count')).toHaveTextContent('5')
  })

  it('shows an indeterminate header checkbox for a partial selection', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const selectAll = screen.getByRole<HTMLInputElement>('checkbox', {
      name: 'Select all shipments on this page',
    })

    expect(selectAll.indeterminate).toBe(false)

    await user.click(screen.getByRole('checkbox', { name: 'Select shipment MRD-90002' }))

    expect(selectAll.indeterminate).toBe(true)
    expect(selectAll.checked).toBe(false)
  })

  it('selects a range with shift-click', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.click(screen.getByRole('checkbox', { name: 'Select shipment MRD-90000' }))
    await user.keyboard('{Shift>}')
    await user.click(screen.getByRole('checkbox', { name: 'Select shipment MRD-90003' }))
    await user.keyboard('{/Shift}')

    expect(screen.getByTestId('selected-count')).toHaveTextContent('4')
  })

  it('disables select-all when there is nothing to select', () => {
    render(<Harness shipments={[]} />)
    expect(
      screen.getByRole('checkbox', { name: 'Select all shipments on this page' }),
    ).toBeDisabled()
  })

  it('opens a shipment from its reference button', async () => {
    const user = userEvent.setup()
    const onOpen = vi.fn()
    const shipments = fixtures()
    render(<Harness shipments={shipments} onOpen={onOpen} />)

    await user.click(
      screen.getByRole('button', { name: 'Open details for shipment MRD-90001' }),
    )

    expect(onOpen).toHaveBeenCalledWith(shipments[1]?.id)
  })

  it('flags an overdue shipment in text, not only by colour', () => {
    const shipments = fixtures(2)
    const first = shipments[0]
    if (!first) throw new Error('fixture set is empty')
    first.promisedAt = new Date(NOW - 5 * 60 * 60 * 1000).toISOString()

    render(<Harness shipments={shipments} />)

    const row = screen.getByRole('checkbox', { name: 'Select shipment MRD-90000' }).closest('tr')
    expect(row).not.toBeNull()
    if (row) {
      expect(within(row).getByText('Late')).toBeInTheDocument()
      expect(within(row).getByTitle('5 hours past promise')).toBeInTheDocument()
    }
  })

  it('does not flag a shipment inside its promised window', () => {
    render(<Harness shipments={fixtures(2)} />)
    expect(screen.queryByText('Late')).not.toBeInTheDocument()
  })
})
