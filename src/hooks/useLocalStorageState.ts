import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { appStorage, storageKey, type SafeStorage } from '../lib/storage'

/**
 * `useState` backed by `localStorage`.
 *
 * The stored value is read lazily on first render, persisted from an effect
 * rather than from inside the state updater, and kept in step across tabs via
 * the `storage` event.
 *
 * `key` is expected to be stable for the lifetime of the component.
 */
export function useLocalStorageState<T>(
  key: string,
  initialValue: T,
  storage: SafeStorage = appStorage,
): [T, Dispatch<SetStateAction<T>>] {
  const [state, setState] = useState<T>(() => storage.read(key, initialValue))

  useEffect(() => {
    storage.write(key, state)
  }, [key, state, storage])

  // The listener needs the current fallback without re-subscribing whenever the
  // caller passes a fresh object literal as the initial value.
  const initialRef = useRef(initialValue)
  initialRef.current = initialValue

  useEffect(() => {
    if (typeof window === 'undefined') return

    const prefixed = storageKey(key)
    const onStorage = (event: StorageEvent) => {
      if (event.key !== prefixed) return
      setState(storage.read(key, initialRef.current))
    }

    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [key, storage])

  return [state, setState]
}
