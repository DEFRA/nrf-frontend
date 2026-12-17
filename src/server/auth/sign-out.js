import { statusCodes } from '../common/constants/status-codes.js'
import { createLogger } from '../common/helpers/logging/logger.js'
import { getSafeRedirect } from '../common/helpers/safe-redirect.js'
import { clearValidationFlashFromCache } from '../common/helpers/form-validation-session/index.js'
import { routePath as startPath } from '../manage/start-page/route-path.js'
import { clearAccountAnswers } from '../request-to-use/helpers/request-to-use-session/index.js'
import { clearAllSessionData } from '../common/helpers/journey-session/index.js'
import { getOidcConfig } from './get-oidc-config.js'
import { CSRF_COOKIE_NAME } from '../common/helpers/csrf.js'

const logger = createLogger()

// Kept apart from the sign-in's redirectTo so a sign-out the user abandons at
// Defra ID cannot send their next sign-in to that page
export const SIGNED_OUT_REDIRECT_KEY = 'signedOutRedirectTo'
export const SIGN_OUT_STATE_KEY = 'signOutState'

/**
 * Clears what the signed-in user entered, so whoever signs in next starts clean.
 * @param {import('@hapi/hapi').Request} request
 */
export function clearSignedInUserAnswers(request) {
  clearAccountAnswers(request)
  clearValidationFlashFromCache(request)
}

/**
 * Ends the service's own session and keeps what the sign-out callback needs.
 * The state kept is the one posted, which Defra ID echoes back, rather than the
 * session's: a page left open from an earlier sign-in posts that sign-in's.
 * @param {object} params
 * @param {import('@hapi/hapi').Request} params.request - a signed-in request
 * @param {string} [params.redirectTo] - the page to return to once signed out
 * @param {(request: import('@hapi/hapi').Request) => void} params.clearAnswers - clears what the user entered
 */
async function endServiceSession({ request, redirectTo, clearAnswers }) {
  /** @type {import('../plugins/defra-identity.js').UserSession} */
  const { sessionId } = request.auth.credentials

  await request.server.app.sessionCache.drop(sessionId)
  request.yar.clear('sessionId')
  clearAnswers(request)
  request.yar.set(SIGNED_OUT_REDIRECT_KEY, getSafeRedirect(redirectTo))
  request.yar.set(SIGN_OUT_STATE_KEY, request.payload?.state)

  logger.info(
    { event: { action: 'sign-out' } },
    `User session ${sessionId} signed out`
  )
}

/**
 * Redirects to the end session endpoint. A 307 makes the browser send the
 * posted form again, sign-out fields and all, to Defra ID. A posted CSRF token
 * goes to Defra ID too, so its cookie is cleared and the next page makes a new
 * one.
 * @param {object} params
 * @param {import('@hapi/hapi').ResponseToolkit} params.h
 * @param {string} params.endSessionEndpoint
 * @returns {import('@hapi/hapi').ResponseObject} the redirect
 */
const redirectToEndSession = ({ h, endSessionEndpoint }) =>
  h
    .redirect(endSessionEndpoint)
    .temporary()
    .rewritable(false)
    .unstate(CSRF_COOKIE_NAME)

/**
 * Signs the user out of the service, then sends a posted sign-out form on to
 * Defra ID's end session endpoint to sign them out there too. Defra ID then
 * returns them to the sign-out callback, which sends them to redirectTo.
 * Signing out clears every journey's answers. A user signing in again to carry
 * on with their request keeps them, losing only those of the signed-in account.
 * @param {object} params
 * @param {import('@hapi/hapi').Request} params.request - a signed-in POST carrying the sign-out form fields
 * @param {import('@hapi/hapi').ResponseToolkit} params.h
 * @param {string} [params.redirectTo] - the page to return to once signed out
 * @param {boolean} [params.keepJourneyAnswers] - true when the user signs in again to carry on
 * @returns {Promise<import('@hapi/hapi').ResponseObject>} the redirect
 */
export async function signOutThroughDefraId({
  request,
  h,
  redirectTo,
  keepJourneyAnswers = false
}) {
  await endServiceSession({
    request,
    redirectTo,
    clearAnswers: keepJourneyAnswers
      ? clearSignedInUserAnswers
      : clearAllSessionData
  })

  try {
    const { end_session_endpoint: endSessionEndpoint } =
      await getOidcConfig(logger)
    return redirectToEndSession({ h, endSessionEndpoint })
  } catch (error) {
    logger.error(
      error,
      'Failed to find the Defra ID end session endpoint; signed out of the service only'
    )
    request.yar.clear(SIGNED_OUT_REDIRECT_KEY)
    return h.redirect(startPath).code(statusCodes.redirectAfterPost)
  }
}
