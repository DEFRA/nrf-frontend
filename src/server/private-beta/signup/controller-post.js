import { createLogger } from '../../common/helpers/logging/logger.js'
import { metricsCounter } from '../../common/helpers/metrics.js'
import { redirectToFormWithValidationErrors } from '../../common/helpers/redirect-to-form-with-validation-errors.js'
import { statusCodes } from '../../common/constants/status-codes.js'
import { isInvitedToPrivateBeta } from '../../common/services/nrf-backend.js'
import {
  ACCESS_COOKIE_NAME,
  grantAccess
} from '../helpers/private-beta-access/access-grant/index.js'
import { maskEmail } from '../helpers/mask-email/index.js'
import { refundInvitedAttempt } from '../helpers/private-beta-rate-limit/index.js'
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

    await refundInvitedAttempt(request)
    const { redirectTo } = takeRedirectTo(request)
    const accessId = await grantAccess({ request, email })
    await metricsCounter('privateBetaAccessGranted')
    return h
      .redirect(getNextPage({ redirectTo }))
      .state(ACCESS_COOKIE_NAME, accessId)
      .code(statusCodes.redirectAfterPost)
  }
}

/**
 * Sends the user back to the form with the error for an email address that
 * is not invited, keeping what they typed, and counts the refusal.
 * @param {{ request: import('@hapi/hapi').Request, h: import('@hapi/hapi').ResponseToolkit }} params
 * @returns {Promise<import('@hapi/hapi').Lifecycle.ReturnValue>} the redirect takeover
 */
async function refuseAccess({ request, h }) {
  logger.warn(
    { event: { action: 'private-beta-access-refused' } },
    `Private beta access refused for ${maskEmail(request.payload.email)}`
  )
  await metricsCounter('privateBetaAccessRefused')
  return redirectToFormWithValidationErrors(request, h, {
    details: [{ path: ['email'], message: notInvitedMessage }]
  })
}
