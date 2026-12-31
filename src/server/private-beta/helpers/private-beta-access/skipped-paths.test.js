import { createMockGateRequest } from '../../../../test-utils/create-mock-request.js'
import { isMapRequest, isPageRequest, isSkipped } from './skipped-paths.js'

const cookiesPath = '/cookies'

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
    expect(isSkipped(createMockGateRequest({ path }))).toBe(true)
  })

  it('skips the submit of the cookie banner, which changes only the cookies the browser itself holds', () => {
    expect(
      isSkipped(createMockGateRequest({ method: 'post', path: cookiesPath }))
    ).toBe(true)
  })

  it.each([
    cookiesPath,
    '/accessibility',
    '/manage/start-page',
    '/request-to-use/enter-address',
    '/api/browser-logs',
    '/os-names-search',
    '/publicity'
  ])('does not skip %s', (path) => {
    expect(isSkipped(createMockGateRequest({ path }))).toBe(false)
  })
})

describe('isMapRequest', () => {
  it.each([
    ['/os-base-map/sea-mask/7/63/42.pbf', true],
    ['/impact-assessor-map/tiles/edp_boundaries/7/63/42.mvt', true],
    ['/os-names-search', false],
    ['/quote/draw-boundary', false]
  ])('answers for %s: %s', (path, expected) => {
    expect(isMapRequest(createMockGateRequest({ path }))).toBe(expected)
  })
})

describe('isPageRequest', () => {
  it('is true for a GET of a page', () => {
    expect(isPageRequest(createMockGateRequest({ path: cookiesPath }))).toBe(
      true
    )
  })

  it('is true for a submit to a path that also serves a page', () => {
    expect(isPageRequest(createMockGateRequest({ method: 'post' }))).toBe(true)
  })

  it('is false for a submit to a path that serves no page', () => {
    expect(
      isPageRequest(
        createMockGateRequest({
          method: 'post',
          path: '/api/browser-logs',
          hasPage: false
        })
      )
    ).toBe(false)
  })

  it.each([
    '/os-base-map/tile/15/10706/16499.pbf',
    '/os-base-map/sea-mask/7/1/2.pbf',
    '/impact-assessor-map/tiles/edp/7/1/2.mvt',
    '/os-names-search'
  ])('is false for %s, which a page requests as data', (path) => {
    expect(isPageRequest(createMockGateRequest({ path }))).toBe(false)
  })
})
