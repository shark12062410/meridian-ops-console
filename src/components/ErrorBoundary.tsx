import { Component, type ErrorInfo, type ReactNode } from 'react'

export interface ErrorBoundaryProps {
  children: ReactNode
  /** Called with the error so a host application can report it. */
  onError?: (error: Error, info: ErrorInfo) => void
}

interface ErrorBoundaryState {
  error: Error | null
}

/**
 * Catches render-time errors from the console so one bad record cannot leave
 * the operator staring at a blank page.
 *
 * Error boundaries have to be class components: there is no hook equivalent of
 * `getDerivedStateFromError`.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error }
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    this.props.onError?.(error, info)
  }

  private readonly handleReset = () => {
    this.setState({ error: null })
  }

  override render(): ReactNode {
    const { error } = this.state

    if (!error) {
      return this.props.children
    }

    return (
      <div className="error-boundary" role="alert">
        <h2 className="error-boundary__title">The console hit an unexpected error</h2>
        <p className="error-boundary__message">
          Nothing was lost — the dispatch service was not touched. Try again, and if it keeps
          happening send this message to the platform team.
        </p>
        <pre className="error-boundary__detail">{error.message}</pre>
        <button type="button" className="button button--primary" onClick={this.handleReset}>
          Try again
        </button>
      </div>
    )
  }
}
