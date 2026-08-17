import { SERVICE_LEVEL_LABELS } from '../domain/labels'
import type { ServiceLevel } from '../domain/types'

export interface ServiceLevelTagProps {
  level: ServiceLevel
}

export function ServiceLevelTag({ level }: ServiceLevelTagProps) {
  return <span className={`service-tag service-tag--${level}`}>{SERVICE_LEVEL_LABELS[level]}</span>
}
