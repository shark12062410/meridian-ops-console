import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ToastContext,
  type Toast,
  type ToastApi,
  type ToastInput,
} from '../hooks/useToasts'
import { ToastRegion } from './ToastRegion'

const DEFAULT_DURATION_MS = 5000

export interface ToastProviderProps {
  children: ReactNode
  /** Overrides the default auto-dismiss delay. Pass 0 to disable it entirely. */
  defaultDurationMs?: number
}

/**
 * Owns the toast queue and its auto-dismiss timers.
 *
 * Every timer is tracked so it can be cancelled when the toast is dismissed by
 * hand and when the provider unmounts — an orphaned timer firing into an
 * unmounted tree is the classic source of "setState on unmounted component".
 */
export function ToastProvider({
  children,
  defaultDurationMs = DEFAULT_DURATION_MS,
}: ToastProviderProps) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const timersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  const nextIdRef = useRef(0)

  const dismiss = useCallback((id: string) => {
    const timer = timersRef.current.get(id)
    if (timer !== undefined) {
      clearTimeout(timer)
      timersRef.current.delete(id)
    }
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const clear = useCallback(() => {
    for (const timer of timersRef.current.values()) {
      clearTimeout(timer)
    }
    timersRef.current.clear()
    setToasts([])
  }, [])

  const push = useCallback(
    (input: ToastInput): string => {
      nextIdRef.current += 1
      const id = `toast-${nextIdRef.current}`
      const durationMs = input.durationMs ?? defaultDurationMs

      const toast: Toast = {
        id,
        tone: input.tone ?? 'info',
        title: input.title,
        durationMs,
        ...(input.description === undefined ? {} : { description: input.description }),
      }

      setToasts((current) => [...current, toast])

      if (durationMs > 0) {
        const timer = setTimeout(() => {
          timersRef.current.delete(id)
          setToasts((current) => current.filter((item) => item.id !== id))
        }, durationMs)
        timersRef.current.set(id, timer)
      }

      return id
    },
    [defaultDurationMs],
  )

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer)
      }
      timers.clear()
    }
  }, [])

  const api = useMemo<ToastApi>(
    () => ({ toasts, push, dismiss, clear }),
    [toasts, push, dismiss, clear],
  )

  return (
    <ToastContext.Provider value={api}>
      {children}
      <ToastRegion toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  )
}
