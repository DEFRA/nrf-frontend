import { isDeepStrictEqual } from 'node:util'
import { getQuoteDataFromCache } from '../../../quote/helpers/quote-session-cache/index.js'
import {
  clearLevy,
  flagImpactReassessment
} from '../request-to-use-session/index.js'

/**
 * Wraps a change page's save (a `saveToSession` or a route handler) so the
 * levy is cleared when the save changes the given quote answer. The levy was
 * priced for the previous answer, so without this a user could skip the
 * review page and submit it. The change is also recorded, so the commitment
 * certificate request asks for the impact to be assessed again. The save must
 * be synchronous, because the answer is compared as soon as it returns.
 * @template {any[]} Args
 * @template Result
 * @param {object} params
 * @param {'housingUnits' | 'boundaryGeojson'} params.answer - the quote answer the levy depends on
 * @param {(request: import('@hapi/hapi').Request, ...args: Args) => Result} params.save - the save to run
 * @returns {(request: import('@hapi/hapi').Request, ...args: Args) => Result} the save, clearing the levy after a change
 */
export const clearLevyWhenAnswerChanges = ({ answer, save }) =>
  function saveAndClearLevyOnChange(request, ...args) {
    const previous = getQuoteDataFromCache(request)?.[answer]
    const result = save(request, ...args)
    if (
      !isDeepStrictEqual(getQuoteDataFromCache(request)?.[answer], previous)
    ) {
      clearLevy(request)
      flagImpactReassessment({
        request,
        boundaryChanged: answer === 'boundaryGeojson'
      })
    }
    return result
  }
