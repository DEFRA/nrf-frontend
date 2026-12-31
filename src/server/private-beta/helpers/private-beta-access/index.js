import { config } from '../../../../config/config.js'
import { checkPrivateBetaAccess } from './check-private-beta-access.js'
import { ACCESS_COOKIE_NAME } from './access-grant/index.js'
import { createPrivateBetaRateLimiter } from '../private-beta-rate-limit/index.js'

const ACCESS_CACHE_SEGMENT = 'private-beta-access'

export const privateBetaAccess = {
  plugin: {
    name: 'private-beta-access',
    /**
     * @param {import('@hapi/hapi').Server} server
     * @param {{ redisClient: import('../../../common/types/redis.js').RedisClient }} options - the session cache's connection, which the rate limiter counts on
     */
    register(server, options) {
      server.state(ACCESS_COOKIE_NAME, {
        ttl: config.get('privateBeta.accessTtl'),
        isSecure: config.get('session.cookie.secure'),
        isHttpOnly: true,
        isSameSite: 'Lax',
        path: '/',
        clearInvalid: true,
        strictHeader: false
      })

      server.app.privateBetaAccessCache = server.cache({
        cache: config.get('session.cache.name'),
        segment: ACCESS_CACHE_SEGMENT,
        expiresIn: config.get('privateBeta.accessTtl')
      })

      server.app.privateBetaRateLimiter = createPrivateBetaRateLimiter(
        options.redisClient
      )

      server.ext('onPreHandler', checkPrivateBetaAccess)
    }
  }
}
