import { getCapacityOriginalReference } from '../build-request-to-use-answers/index.js'
import {
  clearLevy,
  requestToUseSession
} from '../request-to-use-session/index.js'

/**
 * @param {import('@hapi/hapi').Request} request
 * @returns {string | undefined} the original NRL reference the capacity check sends
 */
const getCapacityReference = (request) =>
  getCapacityOriginalReference(requestToUseSession.get(request) ?? {})

/**
 * Wraps the original NRL reference change page's save so the levy is cleared
 * when the save changes the reference the capacity check sends. Without this a
 * user told to use their original commitment, because it covers all their
 * units, could go straight back to check your answers and submit. The other
 * amendment change pages keep the levy: its price does not depend on those
 * answers, and the backend checks the capacity again on submit. The save must
 * be synchronous, because the reference is compared as soon as it returns.
 * @template {any[]} Args
 * @template Result
 * @param {(request: import('@hapi/hapi').Request, ...args: Args) => Result} save - the save to run
 * @returns {(request: import('@hapi/hapi').Request, ...args: Args) => Result} the save, clearing the levy after a change
 */
export const clearLevyWhenOriginalReferenceChanges = (save) =>
  function saveAndClearLevyOnChange(request, ...args) {
    const previous = getCapacityReference(request)
    const result = save(request, ...args)
    if (getCapacityReference(request) !== previous) {
      clearLevy({ request })
    }
    return result
  }
