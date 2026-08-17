import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { BulkActionBar, type BulkActionBarProps } from './BulkActionBar'

function renderBar(overrides: Partial<BulkActionBarProps> = {}) {
  const props: BulkActionBarProps = {
    selectedCount: 3,
    hiddenSelectedCount: 0,
    isApplying: false,
    onApplyStatus: vi.fn(),
    onClearSelection: vi.fn(),
    ...overrides,
  }
  return { props, ...render(<BulkActionBar {...props} />) }
}

describe('BulkActionBar', () => {
  it('renders nothing when no rows are selected', () => {
    const { container } = renderBar({ selectedCount: 0 })
    expect(container).toBeEmptyDOMElement()
  })

  it('announces the selection count politely', () => {
    renderBar({ selectedCount: 3 })
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('3 shipments selected')
  })

  it('uses the singular for one row', () => {
    renderBar({ selectedCount: 1 })
    expect(screen.getByRole('status')).toHaveTextContent('1 shipment selected')
  })

  it('warns when part of the selection is filtered out of view', () => {
    renderBar({ selectedCount: 5, hiddenSelectedCount: 2 })
    expect(screen.getByRole('status')).toHaveTextContent('2 not shown under the current filters')
  })

  it('says nothing about hidden rows when everything is visible', () => {
    renderBar({ selectedCount: 5, hiddenSelectedCount: 0 })
    expect(screen.getByRole('status')).not.toHaveTextContent('not shown')
  })

  it('labels the status select visibly', () => {
    renderBar()
    expect(screen.getByLabelText('Set status to')).toBeInTheDocument()
  })

  it('keeps Apply disabled until a status is chosen', async () => {
    const user = userEvent.setup()
    renderBar()
    const apply = screen.getByRole('button', { name: 'Apply' })

    expect(apply).toBeDisabled()

    await user.selectOptions(screen.getByLabelText('Set status to'), 'held')

    expect(apply).toBeEnabled()
  })

  it('applies the chosen status and resets the select', async () => {
    const user = userEvent.setup()
    const onApplyStatus = vi.fn()
    renderBar({ onApplyStatus })

    await user.selectOptions(screen.getByLabelText('Set status to'), 'delivered')
    await user.click(screen.getByRole('button', { name: 'Apply' }))

    expect(onApplyStatus).toHaveBeenCalledWith('delivered')
    expect(screen.getByLabelText('Set status to')).toHaveValue('')
  })

  it('does not offer draft as a bulk destination', () => {
    renderBar()
    expect(screen.queryByRole('option', { name: 'Draft' })).not.toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Delivered' })).toBeInTheDocument()
  })

  it('locks the controls while a write is in flight', () => {
    renderBar({ isApplying: true })

    expect(screen.getByLabelText('Set status to')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Applying…' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Clear selection' })).toBeDisabled()
  })

  it('clears the selection', async () => {
    const user = userEvent.setup()
    const onClearSelection = vi.fn()
    renderBar({ onClearSelection })

    await user.click(screen.getByRole('button', { name: 'Clear selection' }))

    expect(onClearSelection).toHaveBeenCalledOnce()
  })
})
