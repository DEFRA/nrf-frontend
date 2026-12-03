import { statusCodes } from '../../common/constants/status-codes.js'
import { mustShowCheckEmail } from '../helpers/email-mismatch/index.js'
import { routePath as enterAddressPath } from '../enter-address/route-path.js'

/**
 * Route pre-handler: the page is only for a signed-in account whose email
 * address differs from the quote's, so anyone else is sent on to enter address.
 * @param {import('@hapi/hapi').Request} request
 * @param {import('@hapi/hapi').ResponseToolkit} h
 * @returns {symbol | import('@hapi/hapi').ResponseObject} continue, or a redirect to enter address that takes over the request
 */
export function redirectWhenEmailsMatch(request, h) {
  if (mustShowCheckEmail(request)) {
    return h.continue
  }

  const code =
    request.method === 'post'
      ? statusCodes.redirectAfterPost
      : statusCodes.found
  return h.redirect(enterAddressPath).code(code).takeover()
}
