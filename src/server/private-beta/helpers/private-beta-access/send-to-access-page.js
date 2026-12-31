import { statusCodes } from '../../../common/constants/status-codes.js'
import { privateBetaSession } from '../private-beta-session/index.js'
import { routePath as accessPagePath } from '../../signup/route-path.js'
import { ACCESS_COOKIE_NAME } from './access-grant/index.js'
import { isPageRequest } from './skipped-paths.js'

/**
 * The request to send to the access page.
 * @typedef {object} AccessPageRedirect
 * @property {import('@hapi/hapi').Request} request
 * @property {import('@hapi/hapi').ResponseToolkit} h
 * @property {boolean} [clearCookie]
 */

/**
 * Sends a request without private beta access to the access page. The page
 * the user asked for is remembered for their return. A GET is a 302 and
 * anything else a 303, so that a submitted form is not sent again.
 * @param {AccessPageRedirect} params - clearCookie when the access this browser held is ended
 * @returns {import('@hapi/hapi').ResponseObject} the redirect
 */
export function sendToAccessPage({ request, h, clearCookie = false }) {
  if (isPageRequest(request)) {
    privateBetaSession.save(request, {
      redirectTo: `${request.path}${request.url.search}`
    })
  }

  const redirect = h.redirect(accessPagePath)
  const response =
    request.method === 'get'
      ? redirect
      : redirect.code(statusCodes.redirectAfterPost)

  return (
    clearCookie ? response.unstate(ACCESS_COOKIE_NAME) : response
  ).takeover()
}
