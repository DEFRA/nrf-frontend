import { startAlreadyCommittedSession } from './index.js'
import { createSessionRequest } from '../../../../test-utils/create-session-request.js'
import { committedSavedQuote } from '../../../../test-utils/fixtures/saved-quote.js'
import { staleJourneySession } from '../../../../test-utils/fixtures/session.js'
import { quoteBoundarySession } from '../../../../test-utils/fixtures/boundary-session.js'

describe('startAlreadyCommittedSession', () => {
  const start = () => {
    const request = createSessionRequest({ session: staleJourneySession })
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

  it('should clear the quote, request to use and upload data', () => {
    const request = start()

    for (const key of [
      'quote',
      'requestToUse',
      ...Object.keys(quoteBoundarySession)
    ]) {
      expect(request.yar.get(key)).toBeNull()
    }
  })
})
