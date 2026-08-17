import type { ReactNode } from 'react'

export interface EmptyStateProps {
  title: string
  description: string
  /** Optional call to action, e.g. a button that clears the filters. */
  action?: ReactNode
  tone?: 'neutral' | 'error'
}

export function EmptyState({ title, description, action, tone = 'neutral' }: EmptyStateProps) {
  return (
    <div className={`empty-state empty-state--${tone}`}>
      <p className="empty-state__title">{title}</p>
      <p className="empty-state__description">{description}</p>
      {action ? <div className="empty-state__action">{action}</div> : null}
    </div>
  )
}
