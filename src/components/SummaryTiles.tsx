import { formatCount, formatWeight } from '../lib/format'
import { formatRate, type ShipmentSummary } from '../lib/summary'

export interface SummaryTilesProps {
  summary: ShipmentSummary
  /** Dims the tiles while a fresh count is being fetched. */
  isBusy?: boolean
}

interface Tile {
  key: string
  label: string
  value: string
  detail: string
  tone?: 'neutral' | 'warning' | 'danger'
}

function buildTiles(summary: ShipmentSummary): Tile[] {
  return [
    {
      key: 'total',
      label: 'Shipments',
      value: formatCount(summary.total),
      detail: 'matching the current filters',
    },
    {
      key: 'in-transit',
      label: 'In transit',
      value: formatCount(summary.byStatus.in_transit),
      detail: `${formatCount(summary.byStatus.booked)} booked and waiting`,
    },
    {
      key: 'late',
      label: 'Late',
      value: formatCount(summary.late),
      detail: 'past the promised date',
      tone: summary.late > 0 ? 'danger' : 'neutral',
    },
    {
      key: 'at-risk',
      label: 'Due within 24h',
      value: formatCount(summary.atRisk),
      detail: 'still in play',
      tone: summary.atRisk > 0 ? 'warning' : 'neutral',
    },
    {
      key: 'on-time',
      label: 'On-time rate',
      value: formatRate(summary.onTimeRate),
      detail:
        summary.onTimeRate === null
          ? 'nothing delivered yet'
          : `across ${formatCount(summary.byStatus.delivered)} delivered`,
    },
    {
      key: 'weight',
      label: 'Total weight',
      value: formatWeight(summary.totalWeightKg),
      detail: 'across all matching shipments',
    },
  ]
}

/**
 * The metric strip above the table.
 *
 * Everything here is derived from the loaded rows during render rather than
 * tracked separately, so the tiles cannot drift out of step with the table.
 */
export function SummaryTiles({ summary, isBusy = false }: SummaryTilesProps) {
  const tiles = buildTiles(summary)

  return (
    <section aria-label="Summary" className="summary">
      <dl className="summary__list" aria-busy={isBusy}>
        {tiles.map((tile) => (
          <div key={tile.key} className={`summary-tile summary-tile--${tile.tone ?? 'neutral'}`}>
            <dt className="summary-tile__label">{tile.label}</dt>
            <dd className="summary-tile__value">{tile.value}</dd>
            <p className="summary-tile__detail">{tile.detail}</p>
          </div>
        ))}
      </dl>
    </section>
  )
}
