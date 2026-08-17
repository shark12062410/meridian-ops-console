import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { useToasts } from '../hooks/useToasts'
import { ToastProvider } from './ToastProvider'

function Harness() {
  const { push, clear, toasts } = useToasts()
  return (
    <div>
      <button type="button" onClick={() => push({ title: 'Saved', tone: 'success' })}>
        notify success
      </button>
      <button
        type="button"
        onClick={() => push({ title: 'Dispatch failed', tone: 'error', description: 'HTTP 503' })}
      >
        notify error
      </button>
      <button type="button" onClick={() => clear()}>
        clear
      </button>
      {/* A plain span: <output> carries an implicit `status` role that would
          collide with the toast region's own live regions in queries. */}
      <span data-testid="count">{toasts.length}</span>
    </div>
  )
}

function renderHarness(props: { defaultDurationMs?: number } = {}) {
  return render(
    <ToastProvider defaultDurationMs={props.defaultDurationMs ?? 0}>
      <Harness />
    </ToastProvider>,
  )
}

describe('ToastProvider', () => {
  it('shows a pushed toast', async () => {
    const user = userEvent.setup()
    renderHarness()

    await user.click(screen.getByRole('button', { name: 'notify success' }))

    expect(screen.getByText('Saved')).toBeInTheDocument()
    expect(screen.getByTestId('count')).toHaveTextContent('1')
  })

  it('announces errors assertively and other toasts politely', async () => {
    const user = userEvent.setup()
    renderHarness()

    await user.click(screen.getByRole('button', { name: 'notify error' }))
    await user.click(screen.getByRole('button', { name: 'notify success' }))

    const alerts = screen.getByRole('alert')
    const statuses = screen.getByRole('status')

    expect(alerts).toHaveAttribute('aria-live', 'assertive')
    expect(within(alerts).getByText('Dispatch failed')).toBeInTheDocument()
    expect(statuses).toHaveAttribute('aria-live', 'polite')
    expect(within(statuses).getByText('Saved')).toBeInTheDocument()
  })

  it('labels the tone in text as well as colour', async () => {
    const user = userEvent.setup()
    renderHarness()

    await user.click(screen.getByRole('button', { name: 'notify error' }))

    expect(screen.getByText('Error:')).toBeInTheDocument()
  })

  it('dismisses a toast from its labelled close button', async () => {
    const user = userEvent.setup()
    renderHarness()

    await user.click(screen.getByRole('button', { name: 'notify success' }))
    await user.click(screen.getByRole('button', { name: 'Dismiss notification: Saved' }))

    expect(screen.queryByText('Saved')).not.toBeInTheDocument()
  })

  it('clears every toast at once', async () => {
    const user = userEvent.setup()
    renderHarness()

    await user.click(screen.getByRole('button', { name: 'notify success' }))
    await user.click(screen.getByRole('button', { name: 'notify error' }))
    await user.click(screen.getByRole('button', { name: 'clear' }))

    expect(screen.getByTestId('count')).toHaveTextContent('0')
  })

  it('auto-dismisses after the configured delay', async () => {
    const user = userEvent.setup()
    renderHarness({ defaultDurationMs: 40 })

    await user.click(screen.getByRole('button', { name: 'notify success' }))
    expect(screen.getByText('Saved')).toBeInTheDocument()

    await waitFor(() => {
      expect(screen.queryByText('Saved')).not.toBeInTheDocument()
    })
  })

  it('cancels pending timers when the provider unmounts', async () => {
    const user = userEvent.setup()
    const clearTimeoutSpy = vi.spyOn(globalThis, 'clearTimeout')
    const { unmount } = renderHarness({ defaultDurationMs: 30_000 })

    await user.click(screen.getByRole('button', { name: 'notify success' }))
    clearTimeoutSpy.mockClear()

    unmount()

    expect(clearTimeoutSpy).toHaveBeenCalled()
  })

  it('throws a helpful error when used outside the provider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      expect(() => render(<Harness />)).toThrow(/useToasts must be used inside/)
    } finally {
      spy.mockRestore()
    }
  })
})
