import Boom from '@hapi/boom'
import { RateLimiterRedis, RateLimiterRes } from 'rate-limiter-flexible'
import { config } from '../../../../config/config.js'
import { getClientIp } from '../../../common/helpers/get-client-ip.js'
import { createLogger } from '../../../common/helpers/logging/logger.js'

const logger = createLogger()
// Named for the limit alone, so that its keys are told apart from the access
// grant's, which live in the same Redis
const KEY_PREFIX = 'private-beta-rate-limit'
const WINDOW_SECONDS = 1
const oneSecondMs = 1000

/**
 * The limiter that counts attempts to enter the private beta, by client IP
 * address. It keeps its counts in Redis, so every instance of the service
 * shares one limit. The window is a second; the allowance is the only setting.
 * @param {import('../../../common/types/redis.js').RedisClient} redisClient
 * @returns {import('rate-limiter-flexible').RateLimiterRedis}
 */
export const createPrivateBetaRateLimiter = (redisClient) =>
  new RateLimiterRedis({
    storeClient: redisClient,
    keyPrefix: KEY_PREFIX,
    points: config.get('privateBeta.rateLimit.points'),
    duration: WINDOW_SECONDS
  })

/**
 * The error a limited attempt is answered with: the error page, telling the
 * caller how long to wait before another attempt.
 * @param {RateLimiterRes} result - why the limiter refused the attempt
 * @returns {import('@hapi/boom').Boom}
 */
const tooManyAttempts = (result) => {
  const error = Boom.tooManyRequests()
  error.output.headers['retry-after'] = Math.ceil(
    result.msBeforeNext / oneSecondMs
  ).toString()
  return error
}

/**
 * The address an attempt is counted against: the one the platform's proxy
 * recorded, which a caller cannot choose.
 * @param {import('@hapi/hapi').Request} request
 * @returns {string}
 */
const clientAddress = (request) => getClientIp({ request, trustProxy: true })

/**
 * Counts an attempt to enter the private beta against its client IP address,
 * before the invite list is read, and turns it away once the address is over
 * the limit. An invited address gets its point back from refundInvitedAttempt,
 * so only refused attempts add up.
 * @param {import('@hapi/hapi').Request} request
 * @param {import('@hapi/hapi').ResponseToolkit} h
 * @returns {Promise<import('@hapi/hapi').Lifecycle.ReturnValue>}
 */
async function limitPrivateBetaAttempts(request, h) {
  try {
    await request.server.app.privateBetaRateLimiter.consume(
      clientAddress(request)
    )
  } catch (error) {
    if (error instanceof RateLimiterRes) {
      logger.warn(
        { event: { action: 'private-beta-access-rate-limited' } },
        'Private beta access attempt turned away by the rate limit'
      )
      throw tooManyAttempts(error)
    }
    throw error
  }
  return h.continue
}

export const privateBetaRateLimitPre = { method: limitPrivateBetaAttempts }

/**
 * Gives back the point an invited attempt took when the limiter counted it,
 * so that only refused attempts add up.
 * @param {import('@hapi/hapi').Request} request
 * @returns {Promise<void>}
 */
export const refundInvitedAttempt = async (request) => {
  await request.server.app.privateBetaRateLimiter.reward(clientAddress(request))
}
