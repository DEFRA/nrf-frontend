import { vi } from 'vitest'

/**
 * A mock response toolkit for code that redirects. `redirect` returns a
 * response with `code`, `unstate` and `takeover`, matching how handlers chain
 * them, and `state` sets a cookie on whatever response follows. Create it
 * inside the test that uses it: the global mock reset would empty what its
 * functions return.
 * @returns {{ continue: symbol, state: import('vitest').Mock, response: { code: import('vitest').Mock, unstate: import('vitest').Mock, takeover: import('vitest').Mock }, redirect: import('vitest').Mock }}
 */
export const createMockRedirectToolkit = () => {
  const response = {
    code: vi.fn().mockReturnThis(),
    unstate: vi.fn().mockReturnThis(),
    takeover: vi.fn(() => Symbol('takeover'))
  }
  return {
    continue: Symbol('continue'),
    state: vi.fn(),
    response,
    redirect: vi.fn().mockReturnValue(response)
  }
}
