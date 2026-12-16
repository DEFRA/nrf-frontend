import { describe, it, expect } from 'vitest'
import { buildFrontendUrl } from './build-frontend-url.js'
import { signedOutCallbackUrl } from '../../../test-utils/fixtures/sign-out.js'

describe('buildFrontendUrl', () => {
  it('resolves a path against the configured frontendBaseUrl', () => {
    expect(buildFrontendUrl('/login/return')).toBe(
      'http://localhost:3000/login/return'
    )
    expect(buildFrontendUrl('/login/signed-out')).toBe(signedOutCallbackUrl)
  })
})
