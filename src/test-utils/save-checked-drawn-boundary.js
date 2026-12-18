import { mergeCookies } from './merge-cookies.js'
import { DRAWN_BOUNDARY_SESSION_KEY } from '../server/quote/draw-boundary/controller.js'

const PLUGIN_KEY = 'checkedDrawnBoundary'
const serversWithExtension = new WeakSet()

/**
 * Registers, once per server, an onPreHandler that stores the boundary a
 * request carries in `request.plugins` as the checked drawn boundary, as a
 * successful boundary check does.
 * @param {import('@hapi/hapi').Server} server
 */
const registerCheckedBoundaryExtension = (server) => {
  if (serversWithExtension.has(server)) {
    return
  }
  serversWithExtension.add(server)
  server.ext('onPreHandler', function storeCheckedDrawnBoundary(request, h) {
    const checked = request.plugins[PLUGIN_KEY]
    if (checked) {
      request.yar.set(DRAWN_BOUNDARY_SESSION_KEY, checked)
    }
    return h.continue
  })
}

/**
 * Saves a drawn boundary as if the boundary check had just returned it,
 * without calling the backend: for priming a session where the draw step is
 * not under test.
 * @param {object} params
 * @param {import('@hapi/hapi').Server} params.server
 * @param {string} params.savePath - the draw page's save endpoint, e.g. '/quote/draw-boundary/save'
 * @param {import('../server/common/types/boundary.js').BoundaryCheck} params.boundaryGeojson - the checked boundary
 * @param {string} [params.cookie]
 * @returns {Promise<import('./get-response-and-cookie.js').ResponseWithCookie>} the save response and the session cookie after it
 */
export const saveCheckedDrawnBoundary = async ({
  server,
  savePath,
  boundaryGeojson,
  cookie
}) => {
  registerCheckedBoundaryExtension(server)
  const response = await server.inject({
    method: 'POST',
    url: savePath,
    payload: {},
    headers: cookie ? { cookie } : {},
    plugins: { [PLUGIN_KEY]: boundaryGeojson }
  })
  return {
    response,
    cookie: mergeCookies(cookie, response.headers['set-cookie'])
  }
}
