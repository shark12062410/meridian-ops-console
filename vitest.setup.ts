import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// React Testing Library only auto-cleans when it can detect a global `afterEach`,
// which is not the case with Vitest's `globals: false`. Do it explicitly.
afterEach(() => {
  cleanup()
})
