import type { ReactNode } from 'react'

export interface AppShellProps {
  children: ReactNode
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="app-shell">
      <a className="skip-link" href="#console">
        Skip to shipments
      </a>

      <header className="app-header">
        <div className="app-header__brand">
          <span className="app-header__mark" aria-hidden="true">
            ⬖
          </span>
          <div>
            <p className="app-header__title">Meridian</p>
            <p className="app-header__subtitle">Dispatch operations console</p>
          </div>
        </div>

        <p className="app-header__hint">
          Press <kbd>/</kbd> to search
        </p>
      </header>

      <main className="app-main" id="console">
        {children}
      </main>
    </div>
  )
}
