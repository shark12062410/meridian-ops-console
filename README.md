# Meridian — dispatch operations console

A single-screen console for the people who watch freight move: filter the board,
select the shipments that need attention, and push a status change to the
dispatch service without losing your place.

The service itself is stubbed with an in-memory API that behaves like a network —
variable latency, cancellable requests, rejectable writes — so the interesting
parts of the UI (races, optimistic updates, rollback) are exercised for real.

## Requirements

- Node.js 20 (`.nvmrc` pins it)
- npm (the repository ships a single `package-lock.json`)

## Getting started

```bash
npm install
npm run dev      # http://localhost:5173
```

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server with fast refresh |
| `npm run build` | Type-check, then build to `dist/` |
| `npm run preview` | Serve the built bundle |
| `npm test` | Run the Vitest suite once |
| `npm run test:watch` | Re-run tests on change |
| `npm run lint` | ESLint over the whole repository |
| `npm run typecheck` | `tsc --noEmit` |

## What the console does

- **Filter** by free text (reference, customer, carrier, origin or destination),
  by status, by service level, and by "late only". Search terms are combined,
  and matching ignores case and diacritics — `gdansk` finds `Gdańsk`.
- **Sort** any column from its header. Status sorts by workflow position rather
  than alphabetically, and ties fall back to the unique reference so the order is
  total.
- **Select** rows individually, by range with shift-click, or a whole page at
  once. A selection survives filtering: narrow the board to check something and
  your picks are still there when you widen it again.
- **Dispatch** a status change to one shipment from its detail drawer or to the
  whole selection from the bulk bar. Changes apply optimistically and roll back
  per row if the service rejects them.
- **Inspect** a shipment in a slide-over drawer with its full event timeline.

## Layout

```
src/
├── domain/       Types and display labels. No behaviour.
├── data/         Deterministic fixtures and the in-memory API client.
├── lib/          Pure helpers: query, summary, pagination, formatting, storage.
├── hooks/        Stateful behaviour: loading, selection, focus, toasts, timers.
├── components/   Presentation, wired together by ShipmentConsole.
└── styles/       Design tokens plus one stylesheet per area.
```

The dependency direction is one way: `components → hooks → lib/data → domain`.
Nothing in `lib/` imports React, which is why so much of the logic is covered by
plain unit tests rather than rendered ones.

## Notes on the design

**Requests are sequenced, not just cancelled.** `useShipments` aborts the
request each query change supersedes *and* tags every request with a monotonic
id, dropping any response that is not the newest. Abort alone is not enough:
a response that has already left the service can still land after a newer one.

**Derived values are derived.** Summary counts, the visible page, the late flag
and the active shipment are all computed during render from the loaded rows.
None of them live in their own state, so none of them can drift.

**Colour is never the only signal.** Every status badge carries a glyph and a
text label, overdue rows carry the word "Late", and toasts announce their tone
in hidden text as well as through their border.

**Focus is managed deliberately.** The drawer traps Tab, closes on Escape, and
returns focus to the row that opened it. Clearing the search box returns focus
to the input rather than to a button that has just been removed.

## Testing

Vitest with jsdom and Testing Library. Tests query by role and accessible name,
so they fail when the interface stops being reachable — not just when the markup
changes.

```bash
npm test
```

Fixtures come from a seeded generator (`src/data/seed.ts`); the same
`(count, seed, now)` triple always produces identical records.
