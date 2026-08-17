import { createContext, useContext } from 'react'

export type ToastTone = 'info' | 'success' | 'warning' | 'error'

export interface Toast {
  id: string
  tone: ToastTone
  title: string
  description?: string
  /** Milliseconds before the toast dismisses itself. `0` keeps it up. */
  durationMs: number
}

export interface ToastInput {
  tone?: ToastTone
  title: string
  description?: string
  durationMs?: number
}

export interface ToastApi {
  toasts: readonly Toast[]
  /** Shows a toast and returns its id. */
  push: (toast: ToastInput) => string
  dismiss: (id: string) => void
  clear: () => void
}

export const ToastContext = createContext<ToastApi | null>(null)

export function useToasts(): ToastApi {
  const context = useContext(ToastContext)
  if (!context) {
    throw new Error('useToasts must be used inside a <ToastProvider>')
  }
  return context
}
