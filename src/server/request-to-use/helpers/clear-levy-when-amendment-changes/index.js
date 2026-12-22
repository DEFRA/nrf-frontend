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
 * Wraps an amendment change page's save so the levy is cleared when the save
 * changes the original NRL reference the capacity check behind the levy sends
 * (an amendment of a committed original whose boundary matched only checks
 * the units it adds). Without this a user could change it on check your
 * answers and submit without going back through the review page. Other
 * amendment changes leave the capacity check the same, so keep the levy. The
 * save must be synchronous, because the reference is compared as soon as it
 * returns.
 * @template {any[]} Args
 * @template Result
 * @param {(request: import('@hapi/hapi').Request, ...args: Args) => Result} save - the save to run
 * @returns {(request: import('@hapi/hapi').Request, ...args: Args) => Result} the save, clearing the levy after a change
 */
export const clearLevyWhenAmendmentChanges = (save) =>
  function saveAndClearLevyOnChange(request, ...args) {
    const previous = getCapacityReference(request)
    const result = save(request, ...args)
    if (getCapacityReference(request) !== previous) {
      clearLevy({ request })
    }
    return result
  }
