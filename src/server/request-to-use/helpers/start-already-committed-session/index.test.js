import { startAlreadyCommittedSession } from './index.js'
import { createSessionRequest } from '../../../../test-utils/create-session-request.js'
import { committedSavedQuote } from '../../../../test-utils/fixtures/saved-quote.js'
import { originalNrlReference } from '../../../../test-utils/fixtures/quote.js'

const staleSession = {
  manage: { whatWouldYouLikeToDo: 'quote' },
  quote: { planningType: 'other', housingUnits: 7 },
  retrieveQuote: { hasNrlReference: 'yes', email: 'old@example.com' },
  requestToUse: { nrlReference: originalNrlReference }
}

describe('startAlreadyCommittedSession', () => {
  const start = () => {
    const request = createSessionRequest({ session: staleSession })
    startAlreadyCommittedSession({
      request,
      reference: committedSavedQuote.reference
    })
    return request
  }

  it('should select the request to use journey', () => {
    expect(start().yar.get('manage')).toEqual({
      whatWouldYouLikeToDo: 'request-to-use'
    })
  })

  it('should save only the NRL reference in the retrieve quote answers', () => {
    expect(start().yar.get('retrieveQuote')).toEqual({
      nrlReference: committedSavedQuote.reference
    })
  })

  it('should not seed the quote or the request to use answers', () => {
    const request = start()

    expect(request.yar.get('quote')).toBeFalsy()
    expect(request.yar.get('requestToUse')).toBeFalsy()
  })
})
