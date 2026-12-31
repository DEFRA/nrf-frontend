import { describe, expect, it, vi } from 'vitest'
import { createMockRedirectToolkit } from '../../../../test-utils/create-mock-redirect-toolkit.js'
import { createSessionRequest } from '../../../../test-utils/create-session-request.js'
import { acceptedRequest } from '../../../../test-utils/fixtures/check-your-answers-sessions.js'
import {
  boundaryGeojsonWithEdp,
  redrawnBoundaryGeojsonWithEdp
} from '../../../../test-utils/fixtures/boundary-geojson.js'
import {
  changedHousingUnits,
  fullQuote
} from '../../../../test-utils/fixtures/quote.js'
import { saveQuoteDataToCache } from '../../../quote/helpers/quote-session-cache/index.js'
import { requestToUseSession } from '../request-to-use-session/index.js'
import { clearLevyWhenAnswerChanges } from './index.js'

// The quote answers are saved the way a page saves them, so the stored types
// match what a change page compares against
const createRequest = () => {
  const request = createSessionRequest({
    session: { requestToUse: acceptedRequest }
  })
  saveQuoteDataToCache(request, {
    housingUnits: fullQuote.housingUnits,
    boundaryGeojson: boundaryGeojsonWithEdp
  })
  return request
}

const saveUnits = clearLevyWhenAnswerChanges({
  answer: 'housingUnits',
  save: saveQuoteDataToCache
})

const saveBoundary = clearLevyWhenAnswerChanges({
  answer: 'boundaryGeojson',
  /**
   * Saves a copy of the boundary, so it is compared by value.
   * @param {import('@hapi/hapi').Request} request
   * @param {import('../../../common/types/boundary.js').BoundaryCheck} boundaryGeojson - the boundary to save
   * @returns {void}
   */
  save: (request, boundaryGeojson) => {
    saveQuoteDataToCache(request, {
      boundaryGeojson: structuredClone(boundaryGeojson)
    })
  }
})

describe('clearLevyWhenAnswerChanges', () => {
  it('should clear the levy and the accepted levy when the answer changes', () => {
    const request = createRequest()

    saveUnits(request, { housingUnits: changedHousingUnits })

    const saved = requestToUseSession.get(request)
    expect(saved).not.toHaveProperty('levy')
    expect(saved).not.toHaveProperty('acceptLevy')
  })

  it('should flag a units-only re-assessment when the units change', () => {
    const request = createRequest()

    saveUnits(request, { housingUnits: changedHousingUnits })

    expect(requestToUseSession.get(request).reassessImpact).toEqual({
      boundaryChanged: false
    })
  })

  it('should keep the re-assessment flag when the units are changed back', () => {
    const request = createRequest()

    saveUnits(request, { housingUnits: changedHousingUnits })
    saveUnits(request, { housingUnits: fullQuote.housingUnits })

    expect(requestToUseSession.get(request).reassessImpact).toEqual({
      boundaryChanged: false
    })
  })

  it('should flag a boundary re-assessment that a later units change keeps', () => {
    const request = createRequest()

    saveBoundary(request, redrawnBoundaryGeojsonWithEdp)
    saveUnits(request, { housingUnits: changedHousingUnits })

    expect(requestToUseSession.get(request).reassessImpact).toEqual({
      boundaryChanged: true
    })
  })

  it('should keep the levy when the answer is saved unchanged', () => {
    const request = createRequest()

    saveUnits(request, { housingUnits: fullQuote.housingUnits })

    expect(requestToUseSession.get(request)).toEqual(acceptedRequest)
    expect(requestToUseSession.get(request).reassessImpact).toBeUndefined()
  })

  it.each([
    ['changes', redrawnBoundaryGeojsonWithEdp, undefined],
    ['is saved unchanged', boundaryGeojsonWithEdp, acceptedRequest.levy]
  ])(
    'should compare the boundary by value when it %s',
    (_scenario, boundaryGeojson, expectedLevy) => {
      const request = createRequest()

      saveBoundary(request, boundaryGeojson)

      expect(requestToUseSession.get(request).levy).toEqual(expectedLevy)
    }
  )

  it('should pass the arguments to the save and return its result', () => {
    const request = createRequest()
    const h = createMockRedirectToolkit()
    const save = vi.fn().mockReturnValue('response')

    const result = clearLevyWhenAnswerChanges({ answer: 'housingUnits', save })(
      request,
      h
    )

    expect(save).toHaveBeenCalledWith(request, h)
    expect(result).toBe('response')
  })
})
