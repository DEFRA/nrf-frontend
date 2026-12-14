import { describe, expect, it } from 'vitest'
import { createSessionRequest } from '../../../../test-utils/create-session-request.js'
import { privateBetaSession, takeRedirectTo } from './index.js'

const planningTypePath = '/quote/planning-type'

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
