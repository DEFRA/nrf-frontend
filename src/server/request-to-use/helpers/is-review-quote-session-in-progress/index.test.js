import { describe, expect, it } from 'vitest'
import { checkForValidReviewQuoteSession } from './index.js'
import { createReviewQuoteRequest } from '../../../../test-utils/create-review-quote-request.js'
import { createMockRedirectToolkit } from '../../../../test-utils/create-mock-redirect-toolkit.js'
import {
  acceptLevySession,
  reviewQuoteSession
} from '../../../../test-utils/fixtures/session.js'

const variationPath = '/request-to-use/variation'
const originalCommittedPath = '/request-to-use/original-committed'
const defraAccountIndividualPath = '/request-to-use/defra-account-individual'
const defraAccountOrganisationPath =
  '/request-to-use/defra-account-organisation'
const defraAccountAgentPath = '/request-to-use/defra-account-agent'
const checkYourAnswersPath = '/request-to-use/check-your-answers'
const readThisPath = '/request-to-use/read-this'
const confirmationPath = '/request-to-use/confirmation'
const changeEnterAddressPath = '/request-to-use/change/enter-address'
const changeAcceptLevyPath = '/request-to-use/change/accept-levy'
const changeVariationPath = '/request-to-use/change/variation'
const changeOriginalCommittedPath = '/request-to-use/change/original-committed'
const changeOriginalReferencePath = '/request-to-use/change/original-reference'
const changeOriginalReferenceNotMatchedPath =
  '/request-to-use/change/original-reference-not-matched'
const changeOriginalBoundaryNotMatchedPath =
  '/request-to-use/change/original-boundary-not-matched'
const changeDeleteQuotePath = '/request-to-use/change/delete-quote'
const changeDeleteQuoteDetailsPath =
  '/request-to-use/change/delete-quote-details'
const notEnoughCapacityPath = '/request-to-use/not-enough-capacity'

describe('checkForValidReviewQuoteSession', () => {
  it('continues on the review quote details page when the session is valid', () => {
    const h = createMockRedirectToolkit()

    const result = checkForValidReviewQuoteSession(
      createReviewQuoteRequest({
        path: '/request-to-use/review-quote-details'
      }),
      h
    )

    expect(result).toBe(h.continue)
    expect(h.redirect).not.toHaveBeenCalled()
  })

  it.each([
    {
      scenario: 'the quote session is missing',
      session: { requestToUse: reviewQuoteSession.requestToUse }
    },
    {
      scenario: 'the quote session is initialised but empty',
      session: { quote: {}, requestToUse: reviewQuoteSession.requestToUse }
    },
    {
      scenario: 'the request to use session is missing',
      session: { quote: reviewQuoteSession.quote }
    },
    { scenario: 'neither session exists', session: {} }
  ])('redirects to the start page when $scenario', ({ session }) => {
    const h = createMockRedirectToolkit()

    checkForValidReviewQuoteSession(
      createReviewQuoteRequest({
        path: '/request-to-use/review-quote-details',
        session
      }),
      h
    )

    expect(h.redirect).toHaveBeenCalledWith('/manage/start-page')
  })

  it.each([
    '/request-to-use/enter-email',
    '/quote/planning-type',
    '/manage/start-page'
  ])('does not guard %s', (path) => {
    const h = createMockRedirectToolkit()

    const result = checkForValidReviewQuoteSession(
      createReviewQuoteRequest({ path, session: {} }),
      h
    )

    expect(result).toBe(h.continue)
  })

  it.each([
    '/request-to-use/change/planning-type',
    '/request-to-use/change/confirm-housing',
    '/request-to-use/change/unit-number',
    '/request-to-use/change/application-type-not-available',
    '/request-to-use/change/not-housing',
    '/request-to-use/change/not-in-edp',
    '/request-to-use/change/excluded-area'
  ])('continues on %s when the session is valid', (path) => {
    const h = createMockRedirectToolkit()

    const result = checkForValidReviewQuoteSession(
      createReviewQuoteRequest({ path }),
      h
    )

    expect(result).toBe(h.continue)
    expect(h.redirect).not.toHaveBeenCalled()
  })

  it.each([
    '/request-to-use/change/planning-type',
    '/request-to-use/change/confirm-housing',
    '/request-to-use/change/unit-number',
    '/request-to-use/change/application-type-not-available',
    '/request-to-use/change/not-housing',
    '/request-to-use/change/not-in-edp',
    '/request-to-use/change/excluded-area'
  ])('redirects %s to the start page when the session is missing', (path) => {
    const h = createMockRedirectToolkit()

    checkForValidReviewQuoteSession(
      createReviewQuoteRequest({ path, session: {} }),
      h
    )

    expect(h.redirect).toHaveBeenCalledWith('/manage/start-page')
  })

  // Mid-edit state: choosing a different boundary entry type clears the saved
  // boundary until a new one is drawn or uploaded, so the change pages — and
  // the dropout pages an ineligible change redirects to from them — must not
  // require a complete quote; the user needs them to finish the swap.
  it.each([
    {
      scenario: 'the upload page, reached by switching from a drawn boundary',
      path: '/request-to-use/change/upload-boundary'
    },
    {
      scenario: 'the boundary type page, reached with the browser back button',
      path: '/request-to-use/change/boundary-type'
    },
    {
      scenario:
        'the not housing dropout page, reached by an ineligible housing change',
      path: '/request-to-use/change/not-housing'
    },
    {
      scenario:
        'the application type not available dropout page, reached by an ineligible planning type change',
      path: '/request-to-use/change/application-type-not-available'
    }
  ])('continues on $scenario while the boundary is cleared', ({ path }) => {
    const h = createMockRedirectToolkit()

    const result = checkForValidReviewQuoteSession(
      createReviewQuoteRequest({
        path,
        session: {
          quote: { ...reviewQuoteSession.quote, boundaryGeojson: null },
          requestToUse: reviewQuoteSession.requestToUse
        }
      }),
      h
    )

    expect(result).toBe(h.continue)
    expect(h.redirect).not.toHaveBeenCalled()
  })

  it('continues on the accept levy page when the session is valid', () => {
    const h = createMockRedirectToolkit()

    const result = checkForValidReviewQuoteSession(
      createReviewQuoteRequest({
        path: '/request-to-use/accept-levy',
        session: acceptLevySession
      }),
      h
    )

    expect(result).toBe(h.continue)
    expect(h.redirect).not.toHaveBeenCalled()
  })

  it.each([
    variationPath,
    originalCommittedPath,
    '/request-to-use/delete-quote',
    '/request-to-use/defra-account-user-type',
    defraAccountIndividualPath,
    defraAccountOrganisationPath,
    defraAccountAgentPath,
    '/request-to-use/check-email',
    checkYourAnswersPath,
    readThisPath,
    confirmationPath,
    changeEnterAddressPath,
    changeAcceptLevyPath,
    changeVariationPath,
    changeOriginalCommittedPath,
    changeOriginalReferencePath,
    changeOriginalReferenceNotMatchedPath,
    changeOriginalBoundaryNotMatchedPath,
    changeDeleteQuotePath,
    changeDeleteQuoteDetailsPath,
    notEnoughCapacityPath,
    '/request-to-use/original-reference-not-matched',
    '/request-to-use/original-boundary-not-matched',
    '/request-to-use/use-original-commitment'
  ])('continues on %s when the session is valid', (path) => {
    const h = createMockRedirectToolkit()

    const result = checkForValidReviewQuoteSession(
      createReviewQuoteRequest({ path }),
      h
    )

    expect(result).toBe(h.continue)
  })

  it.each([
    variationPath,
    originalCommittedPath,
    '/request-to-use/delete-quote',
    '/request-to-use/defra-account-user-type',
    defraAccountIndividualPath,
    defraAccountOrganisationPath,
    defraAccountAgentPath,
    '/request-to-use/check-email',
    checkYourAnswersPath,
    readThisPath,
    confirmationPath,
    changeEnterAddressPath,
    changeAcceptLevyPath,
    changeVariationPath,
    changeOriginalCommittedPath,
    changeOriginalReferencePath,
    changeOriginalReferenceNotMatchedPath,
    changeOriginalBoundaryNotMatchedPath,
    changeDeleteQuotePath,
    changeDeleteQuoteDetailsPath,
    notEnoughCapacityPath,
    '/request-to-use/original-reference-not-matched',
    '/request-to-use/original-boundary-not-matched',
    '/request-to-use/use-original-commitment'
  ])('redirects %s to the start page when there is no session', (path) => {
    const h = createMockRedirectToolkit()

    checkForValidReviewQuoteSession(
      createReviewQuoteRequest({ path, session: {} }),
      h
    )

    expect(h.redirect).toHaveBeenCalledWith('/manage/start-page')
  })

  it('redirects the review page to the start page when the boundary is cleared mid-edit', () => {
    const h = createMockRedirectToolkit()

    checkForValidReviewQuoteSession(
      createReviewQuoteRequest({
        path: '/request-to-use/review-quote-details',
        session: {
          quote: { ...reviewQuoteSession.quote, boundaryGeojson: null },
          requestToUse: reviewQuoteSession.requestToUse
        }
      }),
      h
    )

    expect(h.redirect).toHaveBeenCalledWith('/manage/start-page')
  })

  it.each([
    { scenario: 'there is no session', session: {} },
    {
      scenario: 'the quote session is missing',
      session: { requestToUse: acceptLevySession.requestToUse }
    }
  ])(
    'redirects the accept levy page to the start page when $scenario',
    ({ session }) => {
      const h = createMockRedirectToolkit()

      checkForValidReviewQuoteSession(
        createReviewQuoteRequest({
          path: '/request-to-use/accept-levy',
          session
        }),
        h
      )

      expect(h.redirect).toHaveBeenCalledWith('/manage/start-page')
    }
  )

  it('redirects HEAD requests to the start page when there is no session', () => {
    const h = createMockRedirectToolkit()

    checkForValidReviewQuoteSession(
      createReviewQuoteRequest({
        path: '/request-to-use/review-quote-details',
        method: 'head',
        session: {}
      }),
      h
    )

    expect(h.redirect).toHaveBeenCalledWith('/manage/start-page')
  })

  it('does not guard non-GET requests', () => {
    const h = createMockRedirectToolkit()

    const result = checkForValidReviewQuoteSession(
      createReviewQuoteRequest({
        path: '/request-to-use/review-quote-details',
        method: 'post',
        session: {}
      }),
      h
    )

    expect(result).toBe(h.continue)
  })
})
