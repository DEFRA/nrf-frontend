import path from 'path'
import hapi from '@hapi/hapi'
import Scooter from '@hapi/scooter'

import { router } from './router.js'
import { config } from '../config/config.js'
import { pulse } from './common/helpers/pulse.js'
import { catchAll } from './common/helpers/errors.js'
import { applyCacheControlHeaders } from './common/helpers/cache-control-headers.js'
import { getNunjucksConfig } from '../config/nunjucks/nunjucks.js'
import { getRequestTracing } from './common/helpers/request-tracing.js'
import { getRequestLogger } from './common/helpers/logging/request-logger.js'
import { getSessionCache } from './common/helpers/session-cache/session-cache.js'
import { getCacheEngine } from './common/helpers/session-cache/cache-engine.js'
import { waitForRedisClientReady } from './common/helpers/redis-client.js'
import { secureContext } from '@defra/hapi-secure-context'
import { getContentSecurityPolicy } from './common/helpers/content-security-policy.js'
import { applySecurityHeaders } from './common/helpers/security-headers.js'
import { defraIdentity } from './plugins/defra-identity.js'
import { registerAuthRules } from './auth/auth-rules.js'
import { cookies } from './plugins/cookies.js'
import { analyticsCookieMetrics } from './plugins/analytics-cookie-metrics.js'
import { getCsrf } from './common/helpers/csrf.js'
import { privateBetaAccess } from './private-beta/helpers/private-beta-access/index.js'

const AUTH_SESSION_TTL_HOURS = 2
const AUTH_SESSION_TTL_MS = AUTH_SESSION_TTL_HOURS * 60 * 60 * 1000

export async function createServer() {
  const { engine: sessionCacheEngine, client: redisClient } = getCacheEngine()
  const server = hapi.server({
    host: config.get('host'),
    port: config.get('port'),
    routes: {
      validate: {
        options: {
          abortEarly: false
        }
      },
      files: {
        relativeTo: path.resolve(config.get('root'), '.public')
      },
      security: {
        hsts: {
          maxAge: 31536000,
          includeSubDomains: true,
          preload: false
        },
        xss: 'enabled',
        noSniff: true,
        xframe: true
      }
    },
    router: {
      stripTrailingSlash: true
    },
    cache: [
      {
        name: config.get('session.cache.name'),
        engine: sessionCacheEngine
      }
    ],
    state: {
      strictHeader: false
    }
  })
  // The private beta gate is registered first so that its onPreHandler runs
  // ahead of every other one, including the redirect to sign-in
  await server.register([
    { plugin: privateBetaAccess, options: { redisClient } },
    getRequestLogger(),
    getRequestTracing(),
    secureContext,
    pulse,
    getSessionCache(),
    getCsrf(),
    getNunjucksConfig(),
    Scooter,
    getContentSecurityPolicy(),
    cookies
  ])

  if (config.get('isMetricsEnabled')) {
    await server.register(analyticsCookieMetrics)
  }

  // Store session cache on server app for auth plugin access
  server.app.sessionCache = server.cache({
    cache: config.get('session.cache.name'),
    segment: 'sessions',
    expiresIn: AUTH_SESSION_TTL_MS
  })

  await server.register({
    plugin: defraIdentity,
    options: {
      sessionCache: server.app.sessionCache
    }
  })

  registerAuthRules(server)

  // Register routes after auth is configured
  await server.register(router)

  // Sessions are required for core functionality (e.g. persisting quote-journey
  // answers), so refuse to start unless the session store (Redis) is connected.
  server.ext('onPreStart', () => waitForRedisClientReady(redisClient))

  // Blankie only gives its script nonce to views, so errors must be rendered first
  server.ext('onPreResponse', catchAll, { before: 'blankie' })
  server.ext('onPreResponse', applyCacheControlHeaders)
  server.ext('onPreResponse', applySecurityHeaders)

  return server
}
