import { useEffect, useId, useState } from 'react'
import { ASSIGNABLE_STATUSES, EVENT_LABELS, STATUS_LABELS } from '../domain/labels'
import type { Shipment, ShipmentStatus } from '../domain/types'
import { useFocusTrap } from '../hooks/useFocusTrap'
import {
  formatDateTime,
  formatMoney,
  formatPlace,
  formatRelativeTime,
  formatWeight,
} from '../lib/format'
import { ServiceLevelTag } from './ServiceLevelTag'
import { StatusBadge } from './StatusBadge'

export interface ShipmentDrawerProps {
  shipment: Shipment | null
  onClose: () => void
  onStatusChange: (id: string, status: ShipmentStatus) => void
  isSaving: boolean
  now: number
}

interface DetailRow {
  label: string
  value: string
}

function detailRows(shipment: Shipment, now: number): DetailRow[] {
  return [
    { label: 'Customer', value: shipment.customer },
    { label: 'Carrier', value: shipment.carrier },
    { label: 'Origin', value: formatPlace(shipment.origin) },
    { label: 'Destination', value: formatPlace(shipment.destination) },
    { label: 'Weight', value: formatWeight(shipment.weightKg) },
    { label: 'Declared value', value: formatMoney(shipment.declaredValueCents) },
    { label: 'Opened', value: formatDateTime(shipment.createdAt) },
    {
      label: 'Promised',
      value: `${formatDateTime(shipment.promisedAt)} (${formatRelativeTime(shipment.promisedAt, now)})`,
    },
    { label: 'Last update', value: formatRelativeTime(shipment.updatedAt, now) },
  ]
}

/**
 * Slide-over detail panel for a single shipment.
 *
 * It is a modal dialog: focus is trapped inside while it is open, Escape and
 * the backdrop both close it, and focus returns to the row that opened it.
 */
export function ShipmentDrawer({
  shipment,
  onClose,
  onStatusChange,
  isSaving,
  now,
}: ShipmentDrawerProps) {
  const isOpen = shipment !== null
  const titleId = useId()
  const statusId = useId()
  const containerRef = useFocusTrap<HTMLDivElement>(isOpen)
  const [pendingStatus, setPendingStatus] = useState<ShipmentStatus | ''>('')

  // A different shipment means the half-finished status choice no longer
  // applies. Deriving it from the id keeps the two from drifting apart.
  const shipmentId = shipment?.id ?? null
  useEffect(() => {
    setPendingStatus('')
  }, [shipmentId])

  useEffect(() => {
    if (!isOpen) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [isOpen, onClose])

  if (!shipment) return null

  const canApply = pendingStatus !== '' && pendingStatus !== shipment.status && !isSaving

  return (
    <div className="drawer-layer">
      {/* Decorative scrim. Escape and the close button are the accessible
          routes out; this is a pointer convenience on top of them. */}
      <div className="drawer-scrim" onClick={onClose} aria-hidden="true" />

      <div
        ref={containerRef}
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <header className="drawer__header">
          <div>
            <h2 className="drawer__title" id={titleId}>
              {shipment.reference}
            </h2>
            <p className="drawer__subtitle">
              <StatusBadge status={shipment.status} />
              <ServiceLevelTag level={shipment.serviceLevel} />
            </p>
          </div>
          <button type="button" className="drawer__close" onClick={onClose} aria-label="Close details">
            <span aria-hidden="true">×</span>
          </button>
        </header>

        <div className="drawer__body">
          <section aria-label="Shipment details">
            <dl className="detail-grid">
              {detailRows(shipment, now).map((row) => (
                <div key={row.label} className="detail-grid__row">
                  <dt className="detail-grid__label">{row.label}</dt>
                  <dd className="detail-grid__value">{row.value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-label="Update status" className="drawer__section">
            <label className="field-label" htmlFor={statusId}>
              Move to status
            </label>
            <div className="drawer__status-row">
              <select
                id={statusId}
                className="select"
                value={pendingStatus}
                disabled={isSaving}
                onChange={(event) => setPendingStatus(event.target.value as ShipmentStatus | '')}
              >
                <option value="">Choose a status…</option>
                {ASSIGNABLE_STATUSES.filter((status) => status !== shipment.status).map(
                  (status) => (
                    <option key={status} value={status}>
                      {STATUS_LABELS[status]}
                    </option>
                  ),
                )}
              </select>
              <button
                type="button"
                className="button button--primary"
                disabled={!canApply}
                onClick={() => {
                  if (pendingStatus === '') return
                  onStatusChange(shipment.id, pendingStatus)
                }}
              >
                {isSaving ? 'Saving…' : 'Update'}
              </button>
            </div>
          </section>

          <section aria-label="Timeline" className="drawer__section">
            <h3 className="drawer__section-title">Timeline</h3>
            <ol className="timeline">
              {[...shipment.events].reverse().map((event) => (
                <li key={event.id} className="timeline__item">
                  <span className="timeline__marker" aria-hidden="true" />
                  <div>
                    <p className="timeline__label">{EVENT_LABELS[event.kind]}</p>
                    <p className="timeline__note">{event.note}</p>
                    <p className="timeline__time">
                      {formatDateTime(event.at)} · {formatRelativeTime(event.at, now)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </div>
  )
}
