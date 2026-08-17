import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { createShipments } from '../data/seed'
import type { Shipment } from '../domain/types'
import { ShipmentDrawer } from './ShipmentDrawer'

const NOW = Date.parse('2024-06-12T09:00:00.000Z')

function fixture(overrides: Partial<Shipment> = {}): Shipment {
  const base = createShipments({ count: 1, seed: 77, now: NOW })[0]
  if (!base) throw new Error('fixture set is empty')
  return {
    ...base,
    reference: 'MRD-42001',
    customer: 'Cobalt Labs',
    carrier: 'Atlas Freight',
    status: 'in_transit',
    events: [
      { id: 'e1', kind: 'created', at: '2024-06-01T08:00:00.000Z', note: 'Shipment opened' },
      { id: 'e2', kind: 'booked', at: '2024-06-02T08:00:00.000Z', note: 'Tendered to Atlas' },
    ],
    ...overrides,
  }
}

/** Mirrors real usage: a trigger button opens the drawer, so focus has somewhere to return to. */
function Harness({
  onStatusChange = vi.fn(),
  isSaving = false,
  shipment = fixture(),
}: {
  onStatusChange?: (id: string, status: string) => void
  isSaving?: boolean
  shipment?: Shipment
}) {
  const [open, setOpen] = useState(false)

  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Open MRD-42001
      </button>
      <ShipmentDrawer
        shipment={open ? shipment : null}
        onClose={() => setOpen(false)}
        onStatusChange={onStatusChange}
        isSaving={isSaving}
        now={NOW}
      />
    </div>
  )
}

async function openDrawer() {
  const user = userEvent.setup()
  render(<Harness />)
  await user.click(screen.getByRole('button', { name: 'Open MRD-42001' }))
  return user
}

describe('ShipmentDrawer', () => {
  it('renders nothing when no shipment is selected', () => {
    render(<Harness />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('is a modal dialog named after the shipment', async () => {
    await openDrawer()

    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveAccessibleName('MRD-42001')
  })

  it('moves focus into the dialog when it opens', async () => {
    await openDrawer()
    expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement)
  })

  it('returns focus to the trigger when it closes', async () => {
    const user = await openDrawer()

    await user.click(screen.getByRole('button', { name: 'Close details' }))

    expect(screen.getByRole('button', { name: 'Open MRD-42001' })).toHaveFocus()
  })

  it('closes on Escape', async () => {
    const user = await openDrawer()

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open MRD-42001' })).toHaveFocus()
  })

  it('keeps Tab inside the dialog', async () => {
    const user = await openDrawer()
    const dialog = screen.getByRole('dialog')

    for (let i = 0; i < 12; i += 1) {
      await user.tab()
      expect(dialog).toContainElement(document.activeElement as HTMLElement)
    }
  })

  it('wraps backwards from the first control to the last', async () => {
    const user = await openDrawer()
    const dialog = screen.getByRole('dialog')

    await user.tab({ shift: true })

    expect(dialog).toContainElement(document.activeElement as HTMLElement)
  })

  it('shows the shipment details', async () => {
    await openDrawer()

    expect(screen.getByText('Cobalt Labs')).toBeInTheDocument()
    expect(screen.getByText('Atlas Freight')).toBeInTheDocument()
    expect(screen.getByText('Declared value')).toBeInTheDocument()
  })

  it('lists the timeline newest first', async () => {
    await openDrawer()

    const timeline = screen.getByRole('list')
    const items = within(timeline).getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('Booked with carrier')
    expect(items[1]).toHaveTextContent('Record created')
  })

  it('does not offer the status the shipment is already in', async () => {
    await openDrawer()

    const select = screen.getByLabelText('Move to status')
    expect(within(select).queryByRole('option', { name: 'In transit' })).not.toBeInTheDocument()
    expect(within(select).getByRole('option', { name: 'Held' })).toBeInTheDocument()
  })

  it('keeps Update disabled until a different status is chosen', async () => {
    const user = await openDrawer()
    const update = screen.getByRole('button', { name: 'Update' })

    expect(update).toBeDisabled()

    await user.selectOptions(screen.getByLabelText('Move to status'), 'held')

    expect(update).toBeEnabled()
  })

  it('reports the chosen status change', async () => {
    const user = userEvent.setup()
    const onStatusChange = vi.fn()
    const shipment = fixture()
    render(<Harness onStatusChange={onStatusChange} shipment={shipment} />)

    await user.click(screen.getByRole('button', { name: 'Open MRD-42001' }))
    await user.selectOptions(screen.getByLabelText('Move to status'), 'delivered')
    await user.click(screen.getByRole('button', { name: 'Update' }))

    expect(onStatusChange).toHaveBeenCalledWith(shipment.id, 'delivered')
  })

  it('locks the controls while saving', () => {
    render(
      <ShipmentDrawer
        shipment={fixture()}
        onClose={vi.fn()}
        onStatusChange={vi.fn()}
        isSaving
        now={NOW}
      />,
    )

    expect(screen.getByLabelText('Move to status')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled()
  })

  it('closes when the scrim is clicked', async () => {
    const user = await openDrawer()

    const scrim = document.querySelector('.drawer-scrim')
    expect(scrim).not.toBeNull()
    if (scrim) await user.click(scrim)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('drops a half-finished status choice when another shipment is opened', async () => {
    const user = userEvent.setup()
    const first = fixture({ reference: 'MRD-1', id: 'shp_1' })
    const second = fixture({ reference: 'MRD-2', id: 'shp_2' })

    const { rerender } = render(
      <ShipmentDrawer
        shipment={first}
        onClose={vi.fn()}
        onStatusChange={vi.fn()}
        isSaving={false}
        now={NOW}
      />,
    )

    await user.selectOptions(screen.getByLabelText('Move to status'), 'held')
    expect(screen.getByLabelText('Move to status')).toHaveValue('held')

    rerender(
      <ShipmentDrawer
        shipment={second}
        onClose={vi.fn()}
        onStatusChange={vi.fn()}
        isSaving={false}
        now={NOW}
      />,
    )

    expect(screen.getByLabelText('Move to status')).toHaveValue('')
  })
})
