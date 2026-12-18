import { config } from '../../../../config/config.js'
import { checkPrivateBetaAccess } from './check-private-beta-access.js'
import { ACCESS_COOKIE_NAME } from './access-grant/index.js'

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
        expiresIn: config.get('privateBeta.accessTtl')
      })

      server.ext('onPreHandler', checkPrivateBetaAccess)
    }
  }
}
