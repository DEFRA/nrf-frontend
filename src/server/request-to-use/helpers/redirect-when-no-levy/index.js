import { statusCodes } from '../../../common/constants/status-codes.js'
import { routePath as reviewQuoteDetailsPath } from '../../review-quote-details/route-path.js'
import {
  hasCompleteLevy,
  requestToUseSession
} from '../request-to-use-session/index.js'

/**
 * Sends a visitor with no complete levy calculation back to the review and
 * amend page, whose Continue prices a new one. The levy is cleared when the
 * housing units or boundary change, so the browser's back and forward buttons
 * can reach the accept levy page without one.
 * @param {import('@hapi/hapi').Request} request
 * @param {import('@hapi/hapi').ResponseToolkit} h
 * @returns {import('@hapi/hapi').Lifecycle.ReturnValue} continue, or a redirect to the review and amend page
 */
export function redirectWhenNoLevy(request, h) {
  if (hasCompleteLevy(requestToUseSession.get(request))) {
    return h.continue
  }

  return h.redirect(reviewQuoteDetailsPath).code(statusCodes.found).takeover()
}
