import { createLogger } from '../common/helpers/logging/logger.js'
import { statusCodes } from '../common/constants/status-codes.js'
import { getMapTile } from '../common/services/nrf-impact-assessor.js'
import {
  getCachedTile,
  isAerialTilePath,
  isCacheableTilePath,
  setCachedTile
} from '../common/services/tile-cache.js'
import { routePath } from './route-path.js'
import { isAerialHit, proxyTile, serveTile } from './tile-response.js'

const logger = createLogger()

export { routePath }

/**
 * @param {object} params
 * @param {import('@hapi/hapi').ResponseToolkit} params.h
 * @param {string} params.path
 * @param {boolean} params.aerial
 * @returns {Promise<import('@hapi/hapi').ResponseObject | null>}
 */
async function serveFromCache({ h, path, aerial }) {
  const cached = await getCachedTile(path)
  if (!cached) {
    return null
  }

  logger.info(
    { event: { action: 'tile-cache-read' } },
    `Impact assessor tile cache read: ${path}`
  )
  return serveTile({ h, payload: cached, aerial })
}

/**
 * The "no imagery available" placeholder is a 200, so caching it would pin it
 * over a region for the whole TTL.
 *
 * @param {object} params
 * @param {boolean} params.cacheable
 * @param {boolean} params.aerial
 * @param {Response} params.response the impact assessor's response
 * @returns {boolean}
 */
function isStorable({ cacheable, aerial, response }) {
  return cacheable && (!aerial || isAerialHit(response))
}

/**
 * @param {object} params
 * @param {import('@hapi/hapi').ResponseToolkit} params.h
 * @param {string} params.path
 * @param {Buffer} params.payload
 * @param {boolean} params.aerial
 * @returns {Promise<import('@hapi/hapi').ResponseObject>}
 */
async function storeAndServe({ h, path, payload, aerial }) {
  await setCachedTile(path, payload)
  logger.info(
    { event: { action: 'tile-cache-write' } },
    `Impact assessor tile cache write: ${path}`
  )
  return serveTile({ h, payload, aerial })
}

const proxyHandler = {
  method: 'GET',
  path: `${routePath}/{path*}`,
  options: {
    auth: false
  },
  async handler(request, h) {
    const path = request.params.path || ''
    const cacheable = isCacheableTilePath(path)
    const aerial = isAerialTilePath(path)

    try {
      if (cacheable) {
        const cacheHit = await serveFromCache({ h, path, aerial })
        if (cacheHit) {
          return cacheHit
        }
      }

      const response = await getMapTile(path, request)
      const payload = Buffer.from(await response.arrayBuffer())

      if (!response.ok) {
        return h.response(payload).code(response.status)
      }

      return isStorable({ cacheable, aerial, response })
        ? await storeAndServe({ h, path, payload, aerial })
        : proxyTile({ h, payload, response, aerial })
    } catch (err) {
      logger.error(err, `Impact assessor proxy error for ${path || '/'}`)
      return h
        .response('Impact assessor tile request failed')
        .code(statusCodes.badGateway)
    }
  }
}

export default [proxyHandler]
