import { config } from '../../config/config.js'
import { statusCodes } from '../common/constants/status-codes.js'
import { createLogger } from '../common/helpers/logging/logger.js'
import { getSafeRedirect } from '../common/helpers/safe-redirect.js'
import { clearValidationFlashFromCache } from '../common/helpers/form-validation-session/index.js'
import { routePath as startPath } from '../manage/start-page/route-path.js'
import { clearAccountAnswers } from '../request-to-use/helpers/request-to-use-session/index.js'
import { clearAllSessionData } from '../common/helpers/journey-session/index.js'
import { getOidcConfig } from './get-oidc-config.js'
import { getSignOutFormFields } from './sign-out-form.js'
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
 * @param {object} params
 * @param {import('@hapi/hapi').Request} params.request - a signed-in request
 * @param {string} [params.redirectTo] - the page to return to once signed out
 * @param {(request: import('@hapi/hapi').Request) => void} params.clearAnswers - clears what the user entered
 */
async function endServiceSession({ request, redirectTo, clearAnswers }) {
  const { sessionId, signOutState } = request.auth.credentials

  await request.server.app.sessionCache.drop(sessionId)
  request.yar.clear('sessionId')
  clearAnswers(request)
  request.yar.set(SIGNED_OUT_REDIRECT_KEY, getSafeRedirect(redirectTo))
  request.yar.set(SIGN_OUT_STATE_KEY, signOutState)

  logger.info(`User session ${sessionId} signed out`)
}

/**
 * Redirects to the end session endpoint. A 307 makes the browser send the
 * posted form again, sign-out fields and all, to Defra ID. The Defra ID stub
 * only takes a GET, so for it the fields go in the URL instead. A posted CSRF
 * token goes to Defra ID too, so its cookie is cleared and the next page
 * makes a new one.
 * @param {object} params
 * @param {import('@hapi/hapi').ResponseToolkit} params.h
 * @param {string} params.endSessionEndpoint
 * @param {import('../plugins/defra-identity.js').UserSession} params.credentials
 * @returns {import('@hapi/hapi').ResponseObject} the redirect
 */
function redirectToEndSession({ h, endSessionEndpoint, credentials }) {
  if (config.get('defraId.signOutWithPost')) {
    return h
      .redirect(endSessionEndpoint)
      .temporary()
      .rewritable(false)
      .unstate(CSRF_COOKIE_NAME)
  }

  const endSessionUrl = new URL(endSessionEndpoint)
  for (const { name, value } of getSignOutFormFields(credentials)) {
    endSessionUrl.searchParams.set(name, value ?? '')
  }
  return h
    .redirect(endSessionUrl.toString())
    .code(statusCodes.redirectAfterPost)
}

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
  const { credentials } = request.auth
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
    return redirectToEndSession({ h, endSessionEndpoint, credentials })
  } catch (error) {
    logger.error(
      error,
      'Failed to find the Defra ID end session endpoint; signed out of the service only'
    )
    request.yar.clear(SIGNED_OUT_REDIRECT_KEY)
    return h.redirect(startPath).code(statusCodes.redirectAfterPost)
  }
}
