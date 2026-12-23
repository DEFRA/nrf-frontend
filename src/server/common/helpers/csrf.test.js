import { vi } from 'vitest'

import crumb from '@hapi/crumb'

import { getCsrf } from './csrf.js'

const mockConfigGet = vi.hoisted(() => vi.fn().mockReturnValue(false))

vi.mock('../../../config/config.js', () => ({
  config: {
    get: mockConfigGet
  }
}))

describe('#csrf', () => {
  beforeEach(() => {
    mockConfigGet.mockReturnValue(false)
  })

  it('Should use the crumb plugin', () => {
    expect(getCsrf().plugin).toBe(crumb)
  })

  it('Should have key "csrfToken"', () => {
    expect(getCsrf().options.key).toBe('csrfToken')
  })

  it('Should have size 43', () => {
    expect(getCsrf().options.size).toBe(43)
  })

  it('should send the cookie on cross-site navigations but not cross-site posts', () => {
    expect(getCsrf().options.cookieOptions.isSameSite).toBe('Lax')
  })

  describe('cookieOptions.isSecure', () => {
    it('Should be false when not in production', () => {
      expect(getCsrf().options.cookieOptions.isSecure).toBe(false)
    })

    it('Should be true when in production', () => {
      mockConfigGet.mockReturnValue(true)
      expect(getCsrf().options.cookieOptions.isSecure).toBe(true)
    })
  })

  describe('skip', () => {
    it('Should return false when not in test environment', () => {
      expect(getCsrf().options.skip({ path: '/quote/draw-boundary' })).toBe(
        false
      )
    })

    it('Should return true in test environment', () => {
      mockConfigGet.mockReturnValue(true)
      expect(getCsrf().options.skip({ path: '/quote/draw-boundary' })).toBe(
        true
      )
    })

    it('Should return true for /api/browser-logs regardless of environment', () => {
      expect(getCsrf().options.skip({ path: '/api/browser-logs' })).toBe(true)
    })
  })
})
