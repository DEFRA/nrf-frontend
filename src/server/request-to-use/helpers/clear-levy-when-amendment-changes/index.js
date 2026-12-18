import { isDeepStrictEqual } from 'node:util'
import { toAmendment } from '../build-request-to-use-answers/index.js'
import {
  clearLevy,
  requestToUseSession
} from '../request-to-use-session/index.js'

/**
 * @param {import('@hapi/hapi').Request} request
 * @returns {ReturnType<typeof toAmendment> & { originalBoundaryMatched?: boolean }} the amendment answers that apply, and whether the original's boundary matched
 */
const getAmendment = (request) => {
  const requestToUse = requestToUseSession.get(request) ?? {}
  return {
    ...toAmendment(requestToUse),
    originalBoundaryMatched: requestToUse.originalBoundaryMatched
  }
}

/**
 * Wraps an amendment change page's save so the levy is cleared when the save
 * changes the amendment answers that apply. The capacity check behind the levy
 * depends on them (an amendment of a committed original only checks the units
 * it adds), so without this a user could change them on check your answers
 * and submit without going back through the review page. The save must be
 * synchronous, because the answers are compared as soon as it returns.
 * @template {any[]} Args
 * @template Result
 * @param {(request: import('@hapi/hapi').Request, ...args: Args) => Result} save - the save to run
 * @returns {(request: import('@hapi/hapi').Request, ...args: Args) => Result} the save, clearing the levy after a change
 */
export const clearLevyWhenAmendmentChanges = (save) =>
  function saveAndClearLevyOnChange(request, ...args) {
    const previous = getAmendment(request)
    const result = save(request, ...args)
    if (!isDeepStrictEqual(getAmendment(request), previous)) {
      clearLevy(request)
    }
    return result
  }
