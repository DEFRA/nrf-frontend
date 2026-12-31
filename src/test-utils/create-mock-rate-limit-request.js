import { createMockRequest } from './create-mock-request.js'
import { proxyIpAddress, spoofedIpAddress } from './fixtures/ip-addresses.js'

/**
 * Who the request comes from.
 * @typedef {object} RateLimitRequestParams
 * @property {import('rate-limiter-flexible').RateLimiterAbstract} limiter
 * @property {string} clientIp
 * @property {string} [claimedIp]
 */

/**
 * A request for the private beta rate limiter to count. It comes from a
 * client address that the platform's proxy recorded after one the caller
 * claimed.
 * @param {RateLimitRequestParams} params limiter: the limiter the request's server counts on; clientIp: the address the proxy recorded; claimedIp: the address the caller put in the header itself
 * @returns {ReturnType<typeof createMockRequest>}
 */
export const createMockRateLimitRequest = ({
  limiter,
  clientIp,
  claimedIp = spoofedIpAddress
}) =>
  createMockRequest({
    server: { app: { privateBetaRateLimiter: limiter } },
    headers: { 'x-forwarded-for': `${claimedIp}, ${clientIp}` },
    info: { remoteAddress: proxyIpAddress }
  })
