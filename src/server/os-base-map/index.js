import { config } from '../../config/config.js'
import { createLogger } from '../common/helpers/logging/logger.js'
import routes, { routePath } from './routes.js'
import seaMaskRoutes from './sea-mask/routes.js'

const logger = createLogger()

// Serves Ordnance Survey base map resources (vector tiles, sprites, and style metadata)
export const osBaseMap = {
  plugin: {
    name: 'os-base-map',
    register(server) {
      const osApiKey = config.get('map.osApiKey')
      if (osApiKey) {
        logger.info(
          { event: { action: 'map-proxy-register' } },
          `Map proxy registered at ${routePath} → api.os.uk (API key: ${osApiKey.slice(0, 4)}...)`
        )
      } else {
        logger.warn(
          {
            event: {
              action: 'map-proxy-register',
              reason: 'missing-os-api-key'
            }
          },
          'OS API key (OS_API_KEY) is not set — map proxy requests will fail'
        )
      }

      server.route([...seaMaskRoutes, ...routes])
    }
  }
}
