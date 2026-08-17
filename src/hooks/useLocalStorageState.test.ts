import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { createSafeStorage, storageKey } from '../lib/storage'
import { useLocalStorageState } from './useLocalStorageState'

class MemoryStorage implements Storage {
  private map = new Map<string, string>()

  get length(): number {
    return this.map.size
  }

  clear(): void {
    this.map.clear()
  }

  getItem(key: string): string | null {
    return this.map.get(key) ?? null
  }

  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null
  }

  removeItem(key: string): void {
    this.map.delete(key)
  }

  setItem(key: string, value: string): void {
    this.map.set(key, value)
  }
}

describe('useLocalStorageState', () => {
  let backing: MemoryStorage

  beforeEach(() => {
    backing = new MemoryStorage()
  })

  it('starts from the initial value when nothing is stored', () => {
    const storage = createSafeStorage(backing)
    const { result } = renderHook(() => useLocalStorageState('page-size', 25, storage))
    expect(result.current[0]).toBe(25)
  })

  it('rehydrates a stored value', () => {
    backing.setItem(storageKey('page-size'), '50')
    const storage = createSafeStorage(backing)
    const { result } = renderHook(() => useLocalStorageState('page-size', 25, storage))
    expect(result.current[0]).toBe(50)
  })

  it('persists updates', () => {
    const storage = createSafeStorage(backing)
    const { result } = renderHook(() => useLocalStorageState('page-size', 25, storage))

    act(() => {
      result.current[1](100)
    })

    expect(result.current[0]).toBe(100)
    expect(backing.getItem(storageKey('page-size'))).toBe('100')
  })

  it('supports functional updates', () => {
    const storage = createSafeStorage(backing)
    const { result } = renderHook(() => useLocalStorageState('count', 1, storage))

    act(() => {
      result.current[1]((previous) => previous + 4)
    })

    expect(result.current[0]).toBe(5)
    expect(backing.getItem(storageKey('count'))).toBe('5')
  })

  it('falls back when the stored value is corrupt', () => {
    backing.setItem(storageKey('page-size'), 'not-json')
    const storage = createSafeStorage(backing)
    const { result } = renderHook(() => useLocalStorageState('page-size', 25, storage))
    expect(result.current[0]).toBe(25)
  })

  it('picks up a change made in another tab', () => {
    const storage = createSafeStorage(backing)
    const { result } = renderHook(() => useLocalStorageState('page-size', 25, storage))

    act(() => {
      backing.setItem(storageKey('page-size'), '10')
      window.dispatchEvent(new StorageEvent('storage', { key: storageKey('page-size') }))
    })

    expect(result.current[0]).toBe(10)
  })

  it('ignores storage events for other keys', () => {
    const storage = createSafeStorage(backing)
    const { result } = renderHook(() => useLocalStorageState('page-size', 25, storage))

    act(() => {
      backing.setItem(storageKey('something-else'), '999')
      window.dispatchEvent(new StorageEvent('storage', { key: storageKey('something-else') }))
    })

    expect(result.current[0]).toBe(25)
  })

  it('removes its storage listener on unmount', () => {
    const storage = createSafeStorage(backing)
    const { result, unmount } = renderHook(() => useLocalStorageState('page-size', 25, storage))
    const before = result.current[0]

    unmount()

    backing.setItem(storageKey('page-size'), '10')
    window.dispatchEvent(new StorageEvent('storage', { key: storageKey('page-size') }))

    expect(result.current[0]).toBe(before)
  })

  it('survives unavailable storage', () => {
    const storage = createSafeStorage(null)
    const { result } = renderHook(() => useLocalStorageState('page-size', 25, storage))

    act(() => {
      result.current[1](50)
    })

    expect(result.current[0]).toBe(50)
  })
})
