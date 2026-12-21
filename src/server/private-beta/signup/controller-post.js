import { createLogger } from '../../common/helpers/logging/logger.js'
import { redirectToFormWithValidationErrors } from '../../common/helpers/redirect-to-form-with-validation-errors.js'
import { statusCodes } from '../../common/constants/status-codes.js'
import { isInvitedToPrivateBeta } from '../../common/services/nrf-backend.js'
import {
  ACCESS_COOKIE_NAME,
  grantAccess
} from '../helpers/private-beta-access/access-grant/index.js'
import { maskEmail } from '../helpers/mask-email/index.js'
import { giveBackPrivateBetaAttempt } from '../helpers/private-beta-rate-limit/index.js'
import { takeRedirectTo } from '../helpers/private-beta-session/index.js'
import getNextPage from './get-next-page.js'

const logger = createLogger()

const notInvitedMessage =
  'This email address has not been invited to take part in our private beta. Check you have entered the correct email address.'

export const privateBetaSignupPostController = {
  async handler(request, h) {
    const { email } = request.payload

    if (!(await isInvitedToPrivateBeta({ email }))) {
      return refuseAccess({ request, h })
    }

    await giveBackPrivateBetaAttempt(request)
    const { redirectTo } = takeRedirectTo(request)
    const accessId = await grantAccess({ request, email })
    return h
      .redirect(getNextPage({ redirectTo }))
      .state(ACCESS_COOKIE_NAME, accessId)
      .code(statusCodes.redirectAfterPost)
  }
}

/**
 * Sends the user back to the form with the error for an email address that
 * is not invited, keeping what they typed.
 * @param {{ request: import('@hapi/hapi').Request, h: import('@hapi/hapi').ResponseToolkit }} params
 * @returns {import('@hapi/hapi').Lifecycle.ReturnValue} the redirect takeover
 */
function refuseAccess({ request, h }) {
  logger.warn(
    { event: { action: 'private-beta-access-refused' } },
    `Private beta access refused for ${maskEmail(request.payload.email)}`
  )
  return redirectToFormWithValidationErrors(request, h, {
    details: [{ path: ['email'], message: notInvitedMessage }]
  })
}
