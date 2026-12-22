import { describe, expect, it } from 'vitest'
import { createMockRedirectToolkit } from '../../../../test-utils/create-mock-redirect-toolkit.js'
import { createSessionRequest } from '../../../../test-utils/create-session-request.js'
import { acceptedRequest } from '../../../../test-utils/fixtures/check-your-answers-sessions.js'
import { levyWithoutEdp } from '../../../../test-utils/fixtures/levy.js'
import { redirectWhenNoLevy } from './index.js'

const { levy: _levy, ...requestWithoutLevy } = acceptedRequest

describe('redirectWhenNoLevy', () => {
  it('should continue when the levy has been calculated', () => {
    const h = createMockRedirectToolkit()

    const result = redirectWhenNoLevy(
      createSessionRequest({ session: { requestToUse: acceptedRequest } }),
      h
    )

    expect(result).toBe(h.continue)
    expect(h.redirect).not.toHaveBeenCalled()
  })

  it.each([
    ['there is no levy', requestWithoutLevy],
    [
      'the levy was priced without its EDP',
      { ...acceptedRequest, levy: levyWithoutEdp }
    ],
    ['there is no request to use session', null]
  ])(
    'should redirect to the review and amend page when %s',
    (_scenario, requestToUse) => {
      const h = createMockRedirectToolkit()

      const result = redirectWhenNoLevy(
        createSessionRequest({ session: { requestToUse } }),
        h
      )

      expect(h.redirect).toHaveBeenCalledWith(
        '/request-to-use/review-quote-details'
      )
      expect(h.response.code).toHaveBeenCalledWith(302)
      expect(result).toBe(h.response.takeover.mock.results[0].value)
    }
  )
})
