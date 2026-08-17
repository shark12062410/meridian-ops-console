import { useEffect, useRef, type RefObject } from 'react'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

/**
 * Keeps keyboard focus inside a container while it is active.
 *
 * Three things have to happen for a dialog to be usable from the keyboard, and
 * all three are easy to forget:
 *
 * 1. Focus moves into the dialog when it opens, so the next Tab is inside it.
 * 2. Tab and Shift+Tab wrap at the ends instead of escaping to the page behind.
 * 3. Focus returns to whatever opened the dialog when it closes, so the
 *    operator does not get dropped back at the top of the document.
 *
 * @returns a ref to attach to the container element.
 */
export function useFocusTrap<T extends HTMLElement>(active: boolean): RefObject<T | null> {
  const containerRef = useRef<T>(null)
  const restoreRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!active) return

    const container = containerRef.current
    if (!container) return

    restoreRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null

    const focusables = (): HTMLElement[] =>
      Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))

    const initial = focusables()[0]
    if (initial) {
      initial.focus()
    } else {
      container.focus()
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return

      const items = focusables()
      const first = items[0]
      const last = items[items.length - 1]

      if (!first || !last) {
        event.preventDefault()
        container.focus()
        return
      }

      const current = document.activeElement

      if (event.shiftKey && (current === first || current === container)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && current === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown, true)

    return () => {
      document.removeEventListener('keydown', onKeyDown, true)

      const restoreTo = restoreRef.current
      restoreRef.current = null
      // The trigger may itself have been unmounted while the dialog was open.
      if (restoreTo && document.contains(restoreTo)) {
        restoreTo.focus()
      }
    }
  }, [active])

  return containerRef
}
