import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { reviewQuoteDetailsPostController } from './controller-post.js'
import { createSessionRequest } from '../../../test-utils/create-session-request.js'
import { createMockRedirectToolkit } from '../../../test-utils/create-mock-redirect-toolkit.js'
import { setupMswServer } from '../../../test-utils/setup-msw-server.js'
import { mockRecalculateLevy } from '../../../test-utils/mock-recalculate-levy.js'
import { mockCapacityCheck } from '../../../test-utils/mock-capacity-check.js'
import { CAPACITY_OUTCOMES } from '@defra/nrf-library'
import { committedAmendmentAnswers } from '../../../test-utils/fixtures/check-your-answers-sessions.js'
import { reviewQuoteSession } from '../../../test-utils/fixtures/session.js'
import { recalculatedLevy } from '../../../test-utils/fixtures/levy.js'
import {
  boundaryGeojsonWithEdp,
  edpId
} from '../../../test-utils/fixtures/boundary-geojson.js'
import {
  fullQuote,
  originalNrlReference
} from '../../../test-utils/fixtures/quote.js'

const nrlReference = fullQuote.reference
const { housingUnits } = reviewQuoteSession.quote

/**
 * @param {import('../helpers/build-request-to-use-answers/index.js').AmendmentSessionAnswers} [amendmentAnswers] - request to use answers saved alongside the NRL reference
 * @returns {import('@hapi/hapi').Request} a request with a quote and request to use session
 */
const buildRequest = (amendmentAnswers = {}) =>
  createSessionRequest({
    session: {
      quote: { housingUnits, boundaryGeojson: boundaryGeojsonWithEdp },
      requestToUse: { nrlReference, ...amendmentAnswers }
    }
  })

describe('reviewQuoteDetailsPostController', () => {
  const mswServer = setupMswServer()
  let capacityRequests

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    capacityRequests = mockCapacityCheck({ mswServer })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('should recalculate the levy for the saved housing units', async () => {
    vi.setSystemTime(new Date('2026-10-14T09:30:00Z'))
    const requests = mockRecalculateLevy(mswServer)

    await reviewQuoteDetailsPostController.handler(
      buildRequest(),
      createMockRedirectToolkit()
    )

    expect(requests.map(({ body }) => body)).toEqual([
      { edpId, units: housingUnits, requestDate: '2026-10-14T09:30:00.000Z' }
    ])
  })

  it('should save the levy to the request to use session and keep the NRL reference', async () => {
    mockRecalculateLevy(mswServer)
    const request = buildRequest()

    await reviewQuoteDetailsPostController.handler(
      request,
      createMockRedirectToolkit()
    )

    expect(request.yar.get('requestToUse')).toEqual({
      nrlReference,
      levy: recalculatedLevy
    })
  })

  it('should replace a previously saved levy when recalculating again', async () => {
    mockRecalculateLevy(mswServer)
    const request = buildRequest()
    request.yar.set('requestToUse', {
      nrlReference,
      levy: { ...recalculatedLevy, provisionalAmount: 1 }
    })

    await reviewQuoteDetailsPostController.handler(
      request,
      createMockRedirectToolkit()
    )

    expect(request.yar.get('requestToUse').levy).toEqual(recalculatedLevy)
  })

  it('should clear a previously saved accept levy answer', async () => {
    mockRecalculateLevy(mswServer)
    const request = buildRequest()
    request.yar.set('requestToUse', {
      nrlReference,
      levy: recalculatedLevy,
      acceptLevy: 'yes'
    })

    await reviewQuoteDetailsPostController.handler(
      request,
      createMockRedirectToolkit()
    )

    expect(request.yar.get('requestToUse')).toEqual({
      nrlReference,
      levy: recalculatedLevy
    })
  })

  it('should redirect to the accept levy page', async () => {
    mockRecalculateLevy(mswServer)
    const toolkit = createMockRedirectToolkit()

    await reviewQuoteDetailsPostController.handler(buildRequest(), toolkit)

    expect(toolkit.redirect).toHaveBeenCalledWith('/request-to-use/accept-levy')
    expect(toolkit.response.code).toHaveBeenCalledWith(303)
  })

  it('should not save a levy or redirect when the recalculation fails', async () => {
    mockRecalculateLevy(mswServer, { status: 500 })
    const request = buildRequest()
    const toolkit = createMockRedirectToolkit()

    await expect(
      reviewQuoteDetailsPostController.handler(request, toolkit)
    ).rejects.toThrow()

    expect(request.yar.get('requestToUse')).toEqual({ nrlReference })
    expect(toolkit.redirect).not.toHaveBeenCalled()
  })

  describe('capacity check', () => {
    it.each([
      [
        'all the units before the amendment questions are answered',
        {},
        { housingUnits, edpId }
      ],
      [
        'the units with the original NRL reference for an amendment of a committed permission',
        committedAmendmentAnswers,
        { housingUnits, originalNrlReference, edpId }
      ],
      [
        'all the units when the boundary did not match the original NRL reference',
        { ...committedAmendmentAnswers, originalBoundaryMatched: false },
        { housingUnits, edpId }
      ],
      [
        'all the units when the request is not an amendment',
        { ...committedAmendmentAnswers, variation: 'no' },
        { housingUnits, edpId }
      ],
      [
        'all the units for an amendment of a permission that did not rely on the levy',
        { ...committedAmendmentAnswers, originalCommitted: 'no' },
        { housingUnits, edpId }
      ]
    ])('should check %s', async (_, amendmentAnswers, expectedCheck) => {
      mockRecalculateLevy(mswServer)

      await reviewQuoteDetailsPostController.handler(
        buildRequest(amendmentAnswers),
        createMockRedirectToolkit()
      )

      expect(capacityRequests).toEqual([expectedCheck])
    })

    it('should redirect to the not enough capacity page without recalculating the levy when not enough capacity remains', async () => {
      mockCapacityCheck({
        mswServer,
        outcome: CAPACITY_OUTCOMES.notEnoughCapacity
      })
      const levyRequests = mockRecalculateLevy(mswServer)
      const request = buildRequest()
      const toolkit = createMockRedirectToolkit()

      await reviewQuoteDetailsPostController.handler(request, toolkit)

      expect(toolkit.redirect).toHaveBeenCalledWith(
        '/request-to-use/not-enough-capacity'
      )
      expect(toolkit.response.code).toHaveBeenCalledWith(303)
      expect(levyRequests).toEqual([])
      expect(request.yar.get('requestToUse')).toEqual({ nrlReference })
    })

    it('should continue to the accept levy page when the original certificate covers the units', async () => {
      mockCapacityCheck({
        mswServer,
        outcome: CAPACITY_OUTCOMES.originalCoversUnits
      })
      mockRecalculateLevy(mswServer)
      const toolkit = createMockRedirectToolkit()

      await reviewQuoteDetailsPostController.handler(
        buildRequest(committedAmendmentAnswers),
        toolkit
      )

      expect(toolkit.redirect).toHaveBeenCalledWith(
        '/request-to-use/accept-levy'
      )
    })

    it('should not recalculate the levy or redirect when the capacity check fails', async () => {
      mockCapacityCheck({ mswServer, status: 500 })
      const levyRequests = mockRecalculateLevy(mswServer)
      const toolkit = createMockRedirectToolkit()

      await expect(
        reviewQuoteDetailsPostController.handler(buildRequest(), toolkit)
      ).rejects.toThrow()

      expect(levyRequests).toEqual([])
      expect(toolkit.redirect).not.toHaveBeenCalled()
    })
  })
})
