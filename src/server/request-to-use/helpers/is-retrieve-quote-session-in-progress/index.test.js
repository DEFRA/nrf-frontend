import { describe, expect, it } from 'vitest'
import { checkForValidRetrieveQuoteSession } from './index.js'
import { createRetrieveQuoteRequest } from '../../../../test-utils/create-retrieve-quote-request.js'
import { createMockRedirectToolkit } from '../../../../test-utils/create-mock-redirect-toolkit.js'
import { fullQuote } from '../../../../test-utils/fixtures/quote.js'
import {
  quoteJourneySession,
  requestToUseJourneySession
} from '../../../../test-utils/fixtures/session.js'

const validReference = fullQuote.reference
const validEmail = fullQuote.email.address
const alreadyCommittedPath = '/request-to-use/already-committed'
const guardedPaths = [
  '/request-to-use/have-nrl-reference',
  '/request-to-use/enter-nrl-reference',
  '/request-to-use/enter-email',
  '/request-to-use/no-nrl-reference',
  alreadyCommittedPath
]

describe('checkForValidRetrieveQuoteSession', () => {
  it.each(guardedPaths)('continues on %s when the session is valid', (path) => {
    const h = createMockRedirectToolkit()

    const result = checkForValidRetrieveQuoteSession(
      createRetrieveQuoteRequest({
        path,
        session: {
          ...requestToUseJourneySession,
          retrieveQuote: { nrlReference: validReference }
        }
      }),
      h
    )

    expect(result).toBe(h.continue)
    expect(h.redirect).not.toHaveBeenCalled()
  })

  it.each(guardedPaths)(
    'redirects %s to the start page when there is no session',
    (path) => {
      const h = createMockRedirectToolkit()

      checkForValidRetrieveQuoteSession(
        createRetrieveQuoteRequest({ path, session: {} }),
        h
      )

      expect(h.redirect).toHaveBeenCalledWith('/manage/start-page')
    }
  )

  it.each([
    {
      scenario: 'the quote journey was chosen',
      session: { ...quoteJourneySession, retrieveQuote: {} }
    },
    {
      scenario: 'only an email has been saved, with no NRL reference',
      session: {
        manage: requestToUseJourneySession.manage,
        retrieveQuote: { email: validEmail }
      }
    },
    {
      scenario: 'the retrieve quote answers have been cleared',
      session: { manage: requestToUseJourneySession.manage }
    }
  ])('redirects to the start page when $scenario', ({ session }) => {
    const h = createMockRedirectToolkit()

    checkForValidRetrieveQuoteSession(
      createRetrieveQuoteRequest({
        path: '/request-to-use/enter-email',
        session
      }),
      h
    )

    expect(h.redirect).toHaveBeenCalledWith('/manage/start-page')
  })

  it.each([
    '/request-to-use/have-nrl-reference',
    '/request-to-use/enter-nrl-reference',
    '/request-to-use/no-nrl-reference',
    alreadyCommittedPath
  ])(
    'redirects %s to the start page when only an email remains after it was accepted',
    (path) => {
      const h = createMockRedirectToolkit()

      checkForValidRetrieveQuoteSession(
        createRetrieveQuoteRequest({
          path,
          session: {
            manage: requestToUseJourneySession.manage,
            retrieveQuote: { email: validEmail }
          }
        }),
        h
      )

      expect(h.redirect).toHaveBeenCalledWith('/manage/start-page')
    }
  )

  it.each([
    '/request-to-use/have-nrl-reference',
    '/request-to-use/enter-nrl-reference',
    alreadyCommittedPath
  ])(
    'continues on %s after a dropout, when the email sits alongside other answers',
    (path) => {
      const h = createMockRedirectToolkit()

      const result = checkForValidRetrieveQuoteSession(
        createRetrieveQuoteRequest({
          path,
          session: {
            manage: requestToUseJourneySession.manage,
            retrieveQuote: {
              hasNrlReference: 'yes',
              nrlReference: validReference,
              email: validEmail
            }
          }
        }),
        h
      )

      expect(result).toBe(h.continue)
    }
  )

  it('continues on the details do not match page when a quote failed to match', () => {
    const h = createMockRedirectToolkit()

    const result = checkForValidRetrieveQuoteSession(
      createRetrieveQuoteRequest({
        path: '/request-to-use/quote-not-matched',
        session: {
          manage: requestToUseJourneySession.manage,
          retrieveQuote: {
            hasNrlReference: 'yes',
            nrlReference: validReference,
            email: validEmail
          }
        }
      }),
      h
    )

    expect(result).toBe(h.continue)
  })

  it.each([
    { scenario: 'there is no session', session: {} },
    {
      scenario: 'no email was submitted',
      session: {
        manage: requestToUseJourneySession.manage,
        retrieveQuote: { hasNrlReference: 'yes', nrlReference: validReference }
      }
    },
    {
      scenario: 'the email was accepted',
      session: {
        manage: requestToUseJourneySession.manage,
        retrieveQuote: { email: validEmail }
      }
    }
  ])(
    'redirects the details do not match page to the start page when $scenario',
    ({ session }) => {
      const h = createMockRedirectToolkit()

      checkForValidRetrieveQuoteSession(
        createRetrieveQuoteRequest({
          path: '/request-to-use/quote-not-matched',
          session
        }),
        h
      )

      expect(h.redirect).toHaveBeenCalledWith('/manage/start-page')
    }
  )

  it.each([
    {
      scenario: 'only the have an NRL reference answer is saved',
      session: {
        manage: requestToUseJourneySession.manage,
        retrieveQuote: { hasNrlReference: 'yes' }
      }
    },
    {
      scenario: 'the quote journey was chosen',
      session: {
        ...quoteJourneySession,
        retrieveQuote: { nrlReference: validReference }
      }
    }
  ])(
    'redirects the already committed page to the start page when $scenario',
    ({ session }) => {
      const h = createMockRedirectToolkit()

      checkForValidRetrieveQuoteSession(
        createRetrieveQuoteRequest({ path: alreadyCommittedPath, session }),
        h
      )

      expect(h.redirect).toHaveBeenCalledWith('/manage/start-page')
    }
  )

  it.each(['/manage/what-would-you-like-to-do', '/quote/planning-type'])(
    'does not guard %s',
    (path) => {
      const h = createMockRedirectToolkit()

      const result = checkForValidRetrieveQuoteSession(
        createRetrieveQuoteRequest({ path, session: {} }),
        h
      )

      expect(result).toBe(h.continue)
    }
  )

  it('does not guard non-GET requests', () => {
    const h = createMockRedirectToolkit()

    const result = checkForValidRetrieveQuoteSession(
      createRetrieveQuoteRequest({
        path: '/request-to-use/enter-email',
        method: 'post',
        session: {}
      }),
      h
    )

    expect(result).toBe(h.continue)
  })

  describe('prefilled reference', () => {
    it('starts the request to use journey and continues for a valid reference', () => {
      const h = createMockRedirectToolkit()
      const request = createRetrieveQuoteRequest({
        path: '/request-to-use/enter-nrl-reference',
        query: { nrlReference: validReference },
        session: {}
      })

      const result = checkForValidRetrieveQuoteSession(request, h)

      expect(result).toBe(h.continue)
      expect(request.yar.get('manage')).toEqual({
        whatWouldYouLikeToDo: 'request-to-use'
      })
      expect(request.yar.get('retrieveQuote')).toEqual({})
    })

    it('clears the quote and keeps saved retrieve quote answers', () => {
      const saved = { hasNrlReference: 'yes' }
      const request = createRetrieveQuoteRequest({
        path: '/request-to-use/enter-nrl-reference',
        query: { nrlReference: validReference },
        session: { quote: { planningType: 'other' }, retrieveQuote: saved }
      })

      checkForValidRetrieveQuoteSession(request, createMockRedirectToolkit())

      expect(request.yar.get('quote')).toBeNull()
      expect(request.yar.get('retrieveQuote')).toEqual(saved)
    })

    it.each([
      { scenario: 'is invalid', query: { nrlReference: 'not-a-reference' } },
      { scenario: 'is missing', query: {} },
      { scenario: 'is empty', query: { nrlReference: '' } }
    ])(
      'redirects to the start page when the reference $scenario',
      ({ query }) => {
        const h = createMockRedirectToolkit()
        const request = createRetrieveQuoteRequest({
          path: '/request-to-use/enter-nrl-reference',
          query,
          session: {}
        })

        checkForValidRetrieveQuoteSession(request, h)

        expect(h.redirect).toHaveBeenCalledWith('/manage/start-page')
        expect(request.yar.get('manage')).toBeNull()
      }
    )

    it('ignores the reference on other guarded pages', () => {
      const h = createMockRedirectToolkit()
      const request = createRetrieveQuoteRequest({
        path: '/request-to-use/enter-email',
        query: { nrlReference: validReference },
        session: {}
      })

      checkForValidRetrieveQuoteSession(request, h)

      expect(h.redirect).toHaveBeenCalledWith('/manage/start-page')
    })
  })
})

describe('checkForValidRetrieveQuoteSession on the confirmation page', () => {
  it('continues once the email was accepted', () => {
    const h = createMockRedirectToolkit()

    const result = checkForValidRetrieveQuoteSession(
      createRetrieveQuoteRequest({
        path: '/request-to-use/email-confirmation',
        session: {
          manage: requestToUseJourneySession.manage,
          retrieveQuote: { email: validEmail }
        }
      }),
      h
    )

    expect(result).toBe(h.continue)
  })

  it.each([
    { scenario: 'there is no session', session: {} },
    {
      scenario: 'the email was not accepted',
      session: {
        manage: requestToUseJourneySession.manage,
        retrieveQuote: { hasNrlReference: 'yes', nrlReference: validReference }
      }
    }
  ])('redirects to the start page when $scenario', ({ session }) => {
    const h = createMockRedirectToolkit()

    checkForValidRetrieveQuoteSession(
      createRetrieveQuoteRequest({
        path: '/request-to-use/email-confirmation',
        session
      }),
      h
    )

    expect(h.redirect).toHaveBeenCalledWith('/manage/start-page')
  })
})
