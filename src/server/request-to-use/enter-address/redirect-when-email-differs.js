import { statusCodes } from '../../common/constants/status-codes.js'
import { clearValidationFlashFromCache } from '../../common/helpers/form-validation-session/index.js'
import { mustCheckEmail } from '../helpers/email-mismatch/index.js'
import { saveEnterAddress } from '../helpers/request-to-use-session/index.js'
import { routePath as checkEmailPath } from '../check-email/route-path.js'

/**
 * Route pre-handler: a signed-in user whose Defra ID email address differs
 * from the quote's answers the check email page before this one. A signed-out
 * request has already been sent to sign in by the route's auth.
 *
 * The answers arrive on a form from before the user was asked about their
 * email address, so they are saved as Continue would have saved them. An
 * error a failed post left is cleared: the check email page comes next, not
 * the form that would have shown it.
 * @param {import('@hapi/hapi').Request} request
 * @param {import('@hapi/hapi').ResponseToolkit} h
 * @returns {import('@hapi/hapi').Lifecycle.ReturnValue} continue, or a redirect to the check email page that takes over the request
 */
export function redirectWhenEmailDiffers(request, h) {
  if (!mustCheckEmail(request)) {
    return h.continue
  }

  if (request.method === 'post') {
    saveEnterAddress(request, request.payload)
  }
  clearValidationFlashFromCache(request)

  const code =
    request.method === 'post'
      ? statusCodes.redirectAfterPost
      : statusCodes.found
  return h.redirect(checkEmailPath).code(code).takeover()
}
