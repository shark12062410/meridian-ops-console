import { renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useKeyboardShortcut } from './useKeyboardShortcut'

function press(key: string, init: KeyboardEventInit = {}, target: EventTarget = window) {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...init }))
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('useKeyboardShortcut', () => {
  it('fires on a matching key', () => {
    const handler = vi.fn()
    renderHook(() => useKeyboardShortcut({ key: '/' }, handler))

    press('/')

    expect(handler).toHaveBeenCalledOnce()
  })

  it('ignores a different key', () => {
    const handler = vi.fn()
    renderHook(() => useKeyboardShortcut({ key: '/' }, handler))

    press('k')

    expect(handler).not.toHaveBeenCalled()
  })

  it('matches the key case-insensitively', () => {
    const handler = vi.fn()
    renderHook(() => useKeyboardShortcut({ key: 'k', ctrlOrMeta: true }, handler))

    press('K', { ctrlKey: true })

    expect(handler).toHaveBeenCalledOnce()
  })

  it('requires the modifier when one is declared', () => {
    const handler = vi.fn()
    renderHook(() => useKeyboardShortcut({ key: 'k', ctrlOrMeta: true }, handler))

    press('k')
    expect(handler).not.toHaveBeenCalled()

    press('k', { metaKey: true })
    expect(handler).toHaveBeenCalledOnce()
  })

  it('rejects a stray modifier when none is declared', () => {
    const handler = vi.fn()
    renderHook(() => useKeyboardShortcut({ key: '/' }, handler))

    press('/', { ctrlKey: true })

    expect(handler).not.toHaveBeenCalled()
  })

  it('does not hijack typing in a text field', () => {
    const handler = vi.fn()
    renderHook(() => useKeyboardShortcut({ key: '/' }, handler))

    const input = document.createElement('input')
    document.body.append(input)
    press('/', {}, input)

    expect(handler).not.toHaveBeenCalled()
  })

  it('can opt into firing inside a text field', () => {
    const handler = vi.fn()
    renderHook(() =>
      useKeyboardShortcut({ key: 'Escape', allowInInput: true }, handler),
    )

    const input = document.createElement('input')
    document.body.append(input)
    press('Escape', {}, input)

    expect(handler).toHaveBeenCalledOnce()
  })

  it('does nothing while disabled', () => {
    const handler = vi.fn()
    renderHook(() => useKeyboardShortcut({ key: '/' }, handler, false))

    press('/')

    expect(handler).not.toHaveBeenCalled()
  })

  it('calls the latest handler without resubscribing', () => {
    const first = vi.fn()
    const second = vi.fn()
    const addSpy = vi.spyOn(window, 'addEventListener')

    const { rerender } = renderHook(
      ({ handler }: { handler: () => void }) => useKeyboardShortcut({ key: '/' }, handler),
      { initialProps: { handler: first } },
    )

    const subscriptionsAfterMount = addSpy.mock.calls.filter(([type]) => type === 'keydown').length

    rerender({ handler: second })
    press('/')

    expect(second).toHaveBeenCalledOnce()
    expect(first).not.toHaveBeenCalled()
    expect(addSpy.mock.calls.filter(([type]) => type === 'keydown')).toHaveLength(
      subscriptionsAfterMount,
    )
  })

  it('removes its listener on unmount', () => {
    const handler = vi.fn()
    const { unmount } = renderHook(() => useKeyboardShortcut({ key: '/' }, handler))

    unmount()
    press('/')

    expect(handler).not.toHaveBeenCalled()
  })
})
