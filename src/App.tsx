import { useMemo } from 'react'
import { createShipmentApi } from './data/api'
import { createShipments } from './data/seed'
import { AppShell } from './components/AppShell'
import { ErrorBoundary } from './components/ErrorBoundary'
import { ShipmentConsole } from './components/ShipmentConsole'
import { ToastProvider } from './components/ToastProvider'

const DEMO_SHIPMENT_COUNT = 180

export function App() {
  // One API instance for the lifetime of the app: it owns the in-memory store,
  // so recreating it would throw away every edit the operator has made.
  const api = useMemo(
    () => createShipmentApi({ shipments: createShipments({ count: DEMO_SHIPMENT_COUNT }) }),
    [],
  )

  return (
    <ToastProvider>
      <AppShell>
        <ErrorBoundary>
          <ShipmentConsole api={api} />
        </ErrorBoundary>
      </AppShell>
    </ToastProvider>
  )
}
