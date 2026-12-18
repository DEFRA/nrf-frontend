import { vi } from 'vitest'
import { createMockYar } from './create-mock-yar.js'
import { accessCookieName } from './fixtures/private-beta.js'

export const createMockResponseToolkit = () => {
  const mockResponse = { code: vi.fn().mockReturnThis() }
  return { response: vi.fn().mockReturnValue(mockResponse), mockResponse }
}

export const createMockRequest = (overrides = {}) => ({
  payload: {},
  logger: {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn()
  },
  yar: { id: 'test-session-id' },
  ...overrides
})

/**
 * A request as the private beta gate reads it: the access cookie the browser
 * holds, the session it writes to, the access cache it reads, and whether a
 * GET route is registered at the path.
 * @param {object} [options]
 * @param {string} [options.method]
 * @param {string} [options.path]
 * @param {string} [options.search] the query string, with its leading ?
 * @param {string} [options.cookie] the id in the browser's access cookie
 * @param {ReturnType<typeof createMockYar>} [options.yar]
 * @param {boolean} [options.hasPage] whether a GET route is registered at the path
 * @param {import('@hapi/catbox').Policy} [options.cache] the server's private beta access cache
 */
export const createMockGateRequest = ({
  method = 'get',
  path = '/cookies',
  search = '',
  cookie,
  yar = createMockYar(),
  hasPage = true,
  cache
} = {}) => ({
  method,
  path,
  url: { search },
  yar,
  state: cookie ? { [accessCookieName]: cookie } : {},
  server: {
    match: () => (hasPage ? {} : null),
    app: { privateBetaAccessCache: cache }
  }
})
