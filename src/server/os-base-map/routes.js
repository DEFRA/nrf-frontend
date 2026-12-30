import { createLogger } from '../common/helpers/logging/logger.js'
import { statusCodes } from '../common/constants/status-codes.js'
import {
  getOrdnanceSurveyMapUrl,
  ordnanceSurveyMapBaseUrl
} from './ordnance-survey-url.js'
import { osCacheControl } from './os-cache-control.js'
import { routePath } from './route-path.js'

const mapProxyResponseAction = 'map-proxy-response'

const logger = createLogger()

const cacheControlHeader = 'cache-control'

export { routePath }

/**
 * Rewrites api.os.uk URLs in JSON responses to route through our proxy, stripping
 * query strings so the API key isn't leaked to the client.
 *
 * @param {object} params
 * @param {string} params.body
 * @param {string} params.host our own origin, such as https://example.com
 * @returns {string}
 */
function rewriteOrdnanceSurveyMapUrls({ body, host }) {
  const proxyBase = `${host}${routePath}`
  const basePath = new URL(ordnanceSurveyMapBaseUrl).pathname

  try {
    // Walk every value in the JSON using the parse reviver callback
    const json = JSON.parse(body, (_key, value) => {
      if (
        typeof value === 'string' &&
        value.startsWith(ordnanceSurveyMapBaseUrl)
      ) {
        // Extract the sub-path (e.g. /resources/styles) and discard the query string.
        // decodeURIComponent restores MapLibre template tokens like {z}/{y}/{x}
        // that new URL() percent-encodes.
        const subPath = decodeURIComponent(
          new URL(value).pathname.slice(basePath.length)
        )
        return proxyBase + subPath
      }
      return value
    })

    return JSON.stringify(json)
  } catch {
    return body
  }
}

// Binary resources (vector tiles, sprite images) are passed through without parsing.
// Only JSON responses (style definitions, metadata) go through URL rewriting.
function isBinaryPath(path) {
  return path.endsWith('.pbf') || path.endsWith('.png') || path.endsWith('.jpg')
}

/**
 * @param {Response} res the Ordnance Survey response
 * @returns {{ contentType: string, cacheControl: string }}
 */
function getResponseHeaders(res) {
  return {
    contentType: res.headers.get('content-type') || '',
    cacheControl: osCacheControl(res.headers)
  }
}

/**
 * @param {object} params
 * @param {Response} params.res the Ordnance Survey response
 * @param {import('@hapi/hapi').ResponseToolkit} params.h
 * @param {string} params.path
 * @param {number} params.duration milliseconds
 * @returns {Promise<import('@hapi/hapi').ResponseObject>}
 */
async function handleBinaryResponse({ res, h, path, duration }) {
  const { contentType, cacheControl } = getResponseHeaders(res)
  const payload = Buffer.from(await res.arrayBuffer())
  logger.debug(
    { event: { action: mapProxyResponseAction } },
    `Map proxy binary response: ${path} ${res.status} ${payload.length} bytes (${duration}ms)`
  )
  return h
    .response(payload)
    .type(contentType)
    .header(cacheControlHeader, cacheControl)
}

/**
 * @param {object} params
 * @param {Response} params.res the Ordnance Survey response
 * @param {import('@hapi/hapi').ResponseToolkit} params.h
 * @param {import('@hapi/hapi').Request} params.request
 * @param {string} params.path
 * @param {number} params.duration milliseconds
 * @returns {Promise<import('@hapi/hapi').ResponseObject>}
 */
async function handleJsonResponse({ res, h, request, path, duration }) {
  const { contentType, cacheControl } = getResponseHeaders(res)
  const body = await res.text()
  logger.info(
    { event: { action: mapProxyResponseAction } },
    `Map proxy json response: ${path || '/'} ${res.status} ${body.length} chars (${duration}ms)`
  )
  const protocol =
    request.headers['x-forwarded-proto'] || request.server.info.protocol
  const host = `${protocol}://${request.info.host}`
  const rewritten = rewriteOrdnanceSurveyMapUrls({ body, host })
  return h
    .response(rewritten)
    .type(contentType)
    .header(cacheControlHeader, cacheControl)
}

/**
 * @param {object} params
 * @param {Response} params.res the Ordnance Survey response
 * @param {import('@hapi/hapi').ResponseToolkit} params.h
 * @param {string} params.path
 * @param {number} params.duration milliseconds
 * @returns {Promise<import('@hapi/hapi').ResponseObject>}
 */
async function handleUpstreamError({ res, h, path, duration }) {
  logger.warn(
    { event: { action: mapProxyResponseAction, reason: 'upstream-error' } },
    `Map proxy upstream error: ${path || '/'} returned ${res.status} (${duration}ms)`
  )
  const body = Buffer.from(await res.arrayBuffer())
  return h.response(body).code(res.status)
}

/**
 * @param {object} params
 * @param {import('@hapi/hapi').Request} params.request
 * @param {string} params.path
 * @returns {Promise<{ res: Response, duration: number, isBinaryResource: boolean }>}
 */
async function fetchUpstream({ request, path }) {
  const ordnanceSurveyUrl = getOrdnanceSurveyMapUrl({
    path,
    query: request.query
  })
  const isBinaryResource = isBinaryPath(path)
  const logLevel = isBinaryResource ? 'debug' : 'info'

  logger[logLevel](
    { event: { action: 'map-proxy-request' } },
    `Map proxy ${isBinaryResource ? 'binary' : 'json'} request: ${path || '/'}`
  )
  const startTime = Date.now()
  const res = await fetch(ordnanceSurveyUrl, { redirect: 'follow' })
  const duration = Date.now() - startTime

  return { res, duration, isBinaryResource }
}

const proxyHandler = {
  method: 'GET',
  path: `${routePath}/{path*}`,
  options: {
    auth: false
  },
  async handler(request, h) {
    const path = request.params.path || ''

    try {
      const { res, duration, isBinaryResource } = await fetchUpstream({
        request,
        path
      })

      if (!res.ok) {
        return await handleUpstreamError({ res, h, path, duration })
      }

      return isBinaryResource
        ? await handleBinaryResponse({ res, h, path, duration })
        : await handleJsonResponse({ res, h, request, path, duration })
    } catch (err) {
      logger.error(
        err,
        `Map proxy error for ${path || '/'}: ${err.message} (${err.code || 'no error code'})`
      )
      return h.response('Map tile request failed').code(statusCodes.badGateway)
    }
  }
}

export default [proxyHandler]
