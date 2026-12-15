import { describe, expect, it } from 'vitest'
import { createSessionRequest } from '../../../../test-utils/create-session-request.js'
import { privateBetaSession, takeRedirectTo } from './index.js'

const planningTypePath = '/quote/planning-type'
const maxRedirectToLength = 2048

describe('privateBetaSession', () => {
  it('accepts a remembered page up to the length limit', () => {
    const request = createSessionRequest()

    privateBetaSession.save(request, {
      redirectTo: `/${'a'.repeat(maxRedirectToLength - 1)}`
    })

    expect(request.logger.error).not.toHaveBeenCalled()
  })

  it('logs an error for a remembered page longer than the length limit', () => {
    const request = createSessionRequest()

    privateBetaSession.save(request, {
      redirectTo: `/${'a'.repeat(maxRedirectToLength)}`
    })

    expect(request.logger.error).toHaveBeenCalledWith(
      expect.any(Error),
      expect.stringContaining('invalid data on save')
    )
  })
})

describe('takeRedirectTo', () => {
  it('returns the remembered page and clears it', () => {
    const request = createSessionRequest({
      session: { privateBeta: { redirectTo: planningTypePath } }
    })

    expect(takeRedirectTo(request)).toEqual({
      redirectTo: planningTypePath
    })
    expect(privateBetaSession.get(request)).toBeNull()
  })

  it('returns no page when none was remembered', () => {
    const request = createSessionRequest()

    expect(takeRedirectTo(request)).toEqual({})
    expect(privateBetaSession.get(request)).toBeNull()
  })
})
