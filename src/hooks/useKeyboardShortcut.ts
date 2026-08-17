import { useEffect, useRef } from 'react'

export interface Shortcut {
  /** Compared case-insensitively against `KeyboardEvent.key`. */
  key: string
  ctrlOrMeta?: boolean
  shift?: boolean
  /**
   * Whether the shortcut should still fire while a text field has focus.
   * Defaults to false, so a bare `/` does not hijack typing.
   */
  allowInInput?: boolean
}

const TEXT_ENTRY_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT'])

function isTextEntry(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return TEXT_ENTRY_TAGS.has(target.tagName) || target.isContentEditable
}

/**
 * Binds a global keyboard shortcut for as long as the component is mounted.
 *
 * The handler is held in a ref so that passing an inline arrow function does
 * not resubscribe the listener on every render.
 */
export function useKeyboardShortcut(
  shortcut: Shortcut,
  handler: (event: KeyboardEvent) => void,
  enabled = true,
): void {
  const handlerRef = useRef(handler)
  handlerRef.current = handler

  const { key, ctrlOrMeta = false, shift = false, allowInInput = false } = shortcut

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== key.toLowerCase()) return
      if (ctrlOrMeta !== (event.ctrlKey || event.metaKey)) return
      if (shift !== event.shiftKey) return
      if (!allowInInput && isTextEntry(event.target)) return

      handlerRef.current(event)
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [key, ctrlOrMeta, shift, allowInInput, enabled])
}
