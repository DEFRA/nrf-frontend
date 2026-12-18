import { config } from '../../../../config/config.js'
import { checkPrivateBetaAccess } from './check-private-beta-access.js'
import { ACCESS_COOKIE_NAME } from './access-grant/index.js'

// How long an invited email address gives access to the private beta. Every
// request starts the time again. A constant, not a setting: no environment
// changes it.
export const ACCESS_TTL_MS = 10800000

const ACCESS_CACHE_SEGMENT = 'private-beta-access'

export const privateBetaAccess = {
  plugin: {
    name: 'private-beta-access',
    register(server) {
      server.state(ACCESS_COOKIE_NAME, {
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
        expiresIn: ACCESS_TTL_MS
      })

      server.ext('onPreHandler', checkPrivateBetaAccess)
    }
  }
}
