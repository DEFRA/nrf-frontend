import { createHash } from 'node:crypto'

import { config } from '../../config/config.js'
import { mvtContentType } from '../common/constants/content-types.js'
import { privateCacheControl } from '../common/helpers/private-cache-control.js'

const defaultCacheControl = 'no-cache'
const cacheControlHeader = 'cache-control'
const pngContentType = 'image/png'
const jpegContentType = 'image/jpeg'
// PNG file signature: \x89 P N G
const pngMagic = Buffer.from('89504e47', 'hex')
const aerialOutcomeHeader = 'x-aerial-proxy-tile'
const aerialHitOutcome = 'hit'
// How long a browser may show expired imagery while it fetches a new copy.
const aerialStaleSeconds = 2592000

// Users draw against these boundaries, so an expired tile is never reused.
function edpCacheControl() {
  return `public, max-age=${config.get('map.tileCacheControlMaxAge')}, must-revalidate`
}

// APGB imagery is licensed, so it must not be widened to shared caches.
function aerialCacheControl() {
  return privateCacheControl({
    maxAge: config.get('map.aerialTileCacheControlMaxAge'),
    staleSeconds: aerialStaleSeconds
  })
}

/**
 * Aerial tiles are image/jpeg or image/png; sniffing the bytes avoids storing
 * a content type alongside every one.
 *
 * @param {Buffer} payload
 * @returns {string}
 */
function imageContentType(payload) {
  return payload.subarray(0, pngMagic.length).equals(pngMagic)
    ? pngContentType
    : jpegContentType
}

/**
 * Hashing the bytes means a browser only downloads a tile again if publishing
 * new data changed that tile.
 *
 * @param {Buffer} payload
 * @returns {string}
 */
function tileEtag(payload) {
  return createHash('sha256').update(payload).digest('hex')
}

/**
 * @param {Response} response the impact assessor's response
 * @returns {boolean} false for the "no imagery available" placeholder
 */
export function isAerialHit(response) {
  return response.headers.get(aerialOutcomeHeader) === aerialHitOutcome
}

/**
 * Serves a tile that is kept in Redis.
 *
 * @param {object} params
 * @param {import('@hapi/hapi').ResponseToolkit} params.h
 * @param {Buffer} params.payload
 * @param {boolean} params.aerial
 * @returns {import('@hapi/hapi').ResponseObject}
 */
export function serveTile({ h, payload, aerial }) {
  if (aerial) {
    return h
      .response(payload)
      .type(imageContentType(payload))
      .header(cacheControlHeader, aerialCacheControl())
  }

  return h
    .response(payload)
    .type(mvtContentType)
    .header(cacheControlHeader, edpCacheControl())
    .etag(tileEtag(payload))
}

/**
 * Passes on a response that is not kept in Redis.
 *
 * @param {object} params
 * @param {import('@hapi/hapi').ResponseToolkit} params.h
 * @param {Buffer} params.payload
 * @param {Response} params.response the impact assessor's response
 * @param {boolean} params.aerial
 * @returns {import('@hapi/hapi').ResponseObject}
 */
export function proxyTile({ h, payload, response, aerial }) {
  const { headers } = response
  const aerialOutcome = headers.get(aerialOutcomeHeader)
  // Real imagery is browser-cached for the full aerial max-age even when it is
  // too deep to keep in Redis. Placeholders keep the impact assessor's short
  // TTL so a broken region isn't pinned in the browser.
  const cacheControl =
    aerial && isAerialHit(response)
      ? aerialCacheControl()
      : headers.get(cacheControlHeader) || defaultCacheControl
  const proxied = h
    .response(payload)
    .type(headers.get('content-type') || '')
    .header(cacheControlHeader, cacheControl)

  // The IA answers every aerial failure with a 200 placeholder, so without this
  // header a broken layer is indistinguishable from a working one.
  return aerialOutcome
    ? proxied.header(aerialOutcomeHeader, aerialOutcome)
    : proxied
}
