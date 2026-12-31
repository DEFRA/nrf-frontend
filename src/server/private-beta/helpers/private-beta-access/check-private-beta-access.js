import { createLogger } from '../../../common/helpers/logging/logger.js'
import { config } from '../../../../config/config.js'
import { isInvitedToPrivateBeta } from '../../../common/services/nrf-backend.js'
import {
  ACCESS_COOKIE_NAME,
  extendAccess,
  getAccess,
  revokeAccess
} from './access-grant/index.js'
import { sendToAccessPage } from './send-to-access-page.js'
import { isPageRequest, isSkipped } from './skipped-paths.js'

const logger = createLogger()

/**
 * Whether the address that gave this browser access is no longer invited.
 * Only page requests ask the backend: a page makes many requests for data
 * (map tiles, a place search), and a removed user is still caught on their
 * next page.
 * @param {{ request: import('@hapi/hapi').Request, access: import('./access-grant/index.js').PrivateBetaAccess }} params
 * @returns {Promise<boolean>}
 */
const isNoLongerInvited = async ({ request, access }) =>
  isPageRequest(request) &&
  !(await isInvitedToPrivateBeta({ email: access.email }))

/**
 * Lets a request through only when the browser has entered an invited email
 * address and access has not run out. The invite list is read on every page
 * request, so a removed user is sent back on their next page. When the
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

  if (await isNoLongerInvited({ request, access })) {
    logger.warn(
      { event: { action: 'private-beta-access-withdrawn' } },
      'Private beta access withdrawn'
    )
    await revokeAccess({ request, access })
    return sendToAccessPage({ request, h, clearCookie: true })
  }

  await extendAccess({ request, access })
  // Not on data requests: a browser may cache a map tile, cookie included
  if (isPageRequest(request)) {
    h.state(ACCESS_COOKIE_NAME, access.id)
  }
  return h.continue
}
