import { statusCodes } from '../../common/constants/status-codes.js'
import { mustCheckEmail } from '../helpers/email-mismatch/index.js'
import { routePath as checkEmailPath } from '../check-email/route-path.js'

/**
 * Route pre-handler: a signed-in user whose Defra ID email address differs
 * from the quote's answers the check email page before this one. A signed-out
 * request has already been sent to sign in by the route's auth.
 * @param {import('@hapi/hapi').Request} request
 * @param {import('@hapi/hapi').ResponseToolkit} h
 * @returns {symbol | import('@hapi/hapi').ResponseObject} continue, or a redirect to the check email page that takes over the request
 */
export function redirectWhenEmailDiffers(request, h) {
  if (!mustCheckEmail(request)) {
    return h.continue
  }

  const code =
    request.method === 'post'
      ? statusCodes.redirectAfterPost
      : statusCodes.found
  return h.redirect(checkEmailPath).code(code).takeover()
}
