import type { Toast, ToastTone } from '../hooks/useToasts'

const TONE_GLYPHS: Record<ToastTone, string> = {
  info: 'i',
  success: '✓',
  warning: '!',
  error: '✕',
}

const TONE_PREFIXES: Record<ToastTone, string> = {
  info: 'Information',
  success: 'Success',
  warning: 'Warning',
  error: 'Error',
}

export interface ToastRegionProps {
  toasts: readonly Toast[]
  onDismiss: (id: string) => void
}

function ToastCard({ toast, onDismiss }: { toast: Toast; onDismiss: (id: string) => void }) {
  return (
    <li className={`toast toast--${toast.tone}`}>
      <span className="toast__glyph" aria-hidden="true">
        {TONE_GLYPHS[toast.tone]}
      </span>
      <div className="toast__body">
        <p className="toast__title">
          <span className="visually-hidden">{TONE_PREFIXES[toast.tone]}: </span>
          {toast.title}
        </p>
        {toast.description ? <p className="toast__description">{toast.description}</p> : null}
      </div>
      <button
        type="button"
        className="toast__dismiss"
        onClick={() => onDismiss(toast.id)}
        aria-label={`Dismiss notification: ${toast.title}`}
      >
        <span aria-hidden="true">×</span>
      </button>
    </li>
  )
}

/**
 * Renders the toast queue into two live regions.
 *
 * Errors and warnings go into an assertive region so a screen reader announces
 * a failed dispatch immediately; everything else is polite and waits its turn.
 * The tone is also carried by a glyph and a visually hidden prefix, so the
 * meaning never depends on the colour of the card.
 */
export function ToastRegion({ toasts, onDismiss }: ToastRegionProps) {
  const urgent = toasts.filter((toast) => toast.tone === 'error' || toast.tone === 'warning')
  const polite = toasts.filter((toast) => toast.tone !== 'error' && toast.tone !== 'warning')

  return (
    <div className="toast-region">
      <ul className="toast-list" role="alert" aria-live="assertive" aria-label="Alerts">
        {urgent.map((toast) => (
          <ToastCard key={toast.id} toast={toast} onDismiss={onDismiss} />
        ))}
      </ul>
      <ul className="toast-list" role="status" aria-live="polite" aria-label="Notifications">
        {polite.map((toast) => (
          <ToastCard key={toast.id} toast={toast} onDismiss={onDismiss} />
        ))}
      </ul>
    </div>
  )
}
