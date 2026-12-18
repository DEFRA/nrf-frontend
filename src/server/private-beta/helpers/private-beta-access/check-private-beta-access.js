import { createLogger } from '../../../common/helpers/logging/logger.js'
import { config } from '../../../../config/config.js'
import { isInvitedToPrivateBeta } from '../../../common/services/nrf-backend.js'
import { maskEmail } from '../mask-email/index.js'
import { extendAccess, getAccess, revokeAccess } from './access-grant/index.js'
import { sendToAccessPage } from './send-to-access-page.js'
import { isSkipped } from './skipped-paths.js'

const logger = createLogger()

/**
 * Lets a request through only when the browser has entered an invited email
 * address and access has not run out. The invite list is read on every
 * request, so a removed user is sent back on their next request. When the
 * backend cannot answer, the error propagates and no page is shown.
 * @param {import('@hapi/hapi').Request} request
 * @param {import('@hapi/hapi').ResponseToolkit} h
 * @returns {Promise<import('@hapi/hapi').Lifecycle.ReturnValue>}
 */
export async function checkPrivateBetaAccess(request, h) {
  if (!config.get('privateBeta.accessRequired') || isSkipped(request)) {
    return h.continue
  }

  const access = await getAccess(request)
  if (!access) {
    return sendToAccessPage({ request, h })
  }

  if (await isInvitedToPrivateBeta({ email: access.email })) {
    await extendAccess({ request, access })
    return h.continue
  }

  logger.warn(
    { event: { action: 'private-beta-access-withdrawn' } },
    `Private beta access withdrawn for ${maskEmail(access.email)}`
  )
  await revokeAccess({ request, access })
  return sendToAccessPage({ request, h, clearCookie: true })
}
