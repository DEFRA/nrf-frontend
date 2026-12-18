import { isPageRequest, isSkipped } from './skipped-paths.js'

/**
 * @param {string} path
 * @param {{ method?: string, hasPage?: boolean }} [options] hasPage: whether
 *   a GET route is registered at the path
 */
const createRequest = (path, { method = 'get', hasPage = true } = {}) => ({
  method,
  path,
  server: { match: () => (hasPage ? {} : null) }
})

describe('isSkipped', () => {
  it.each([
    '/private-beta-signup',
    '/favicon.ico',
    '/health',
    '/version',
    '/auth/sign-in',
    '/auth/sign-out',
    '/auth/change-organisation',
    '/login/return',
    '/login/signed-out',
    '/admin/tile-cache',
    '/public/javascripts/application.js'
  ])('skips %s', (path) => {
    expect(isSkipped(createRequest(path))).toBe(true)
  })

  it.each([
    '/cookies',
    '/accessibility',
    '/manage/start-page',
    '/request-to-use/enter-address',
    '/api/browser-logs',
    '/os-names-search',
    '/publicity'
  ])('does not skip %s', (path) => {
    expect(isSkipped(createRequest(path))).toBe(false)
  })
})

describe('isPageRequest', () => {
  it('is true for a GET of a page', () => {
    expect(isPageRequest(createRequest('/cookies'))).toBe(true)
  })

  it('is true for a submit to a path that also serves a page', () => {
    expect(isPageRequest(createRequest('/cookies', { method: 'post' }))).toBe(
      true
    )
  })

  it('is false for a submit to a path that serves no page', () => {
    expect(
      isPageRequest(createRequest('/api/browser-logs', { method: 'post' }))
    ).toBe(false)
  })

  it.each([
    '/os-base-map/tile/15/10706/16499.pbf',
    '/os-base-map/sea-mask/7/1/2.pbf',
    '/impact-assessor-map/tiles/edp/7/1/2.mvt',
    '/os-names-search'
  ])('is false for %s, which a page requests as data', (path) => {
    expect(isPageRequest(createRequest(path))).toBe(false)
  })
})
