import convict from 'convict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import convictFormatWithValidator from 'convict-format-with-validator'

const dirname = path.dirname(fileURLToPath(import.meta.url))

const oneHourMs = 3600000
const oneWeekMs = 604800000
const thirtyDaysSeconds = 2592000
const oneWeekSeconds = 604800
const oneDaySeconds = 86400
const fiveMinutesSeconds = 300
const fiveSecondsMs = 5000

const threeHoursMs = 10800000

// An hour longer than the private beta access period (a constant in the
// private beta gate), so a user who comes back after access has run out still
// has the answers they entered
const sessionTtlMs = threeHoursMs + oneHourMs

const SESSION_RATE_LIMIT_MAX = 60
const SESSION_RATE_LIMIT_MAX_TEST = 35

const PRIVATE_BETA_RATE_LIMIT_POINTS = 3

const isProduction = process.env.NODE_ENV === 'production'
const isTest = process.env.NODE_ENV === 'test'

const isDevelopment = process.env.NODE_ENV === 'development'

convict.addFormats(convictFormatWithValidator)

/**
 * Convict `format` validator that fails closed at startup when a secret
 * is unset in production. Allows empty values in dev/test so local stacks
 * without auth wired (e.g. paired with stale upstream images) still boot.
 */
const requireInProduction = (envName) => (val) => {
  if (isProduction && !val) {
    throw new Error(`${envName} is required in production`)
  }
}

export const config = convict({
  serviceVersion: {
    doc: 'The service version, this variable is injected into your docker container in CDP environments',
    format: String,
    nullable: true,
    default: null,
    env: 'SERVICE_VERSION'
  },
  host: {
    doc: 'The IP address to bind',
    format: 'ipaddress',
    default: '0.0.0.0',
    env: 'HOST'
  },
  port: {
    doc: 'The port to bind.',
    format: 'port',
    default: 3000,
    env: 'PORT'
  },
  staticCacheTimeout: {
    doc: 'Static cache timeout in milliseconds',
    format: Number,
    default: oneWeekMs,
    env: 'STATIC_CACHE_TIMEOUT'
  },
  serviceName: {
    doc: 'Applications Service Name',
    format: String,
    default: 'Nature restoration levy'
  },
  phaseBanner: {
    feedbackUrl: {
      doc: 'URL for the phase banner feedback link',
      format: String,
      default:
        'https://defragroup.eu.qualtrics.com/jfe/form/SV_9yRhrdtbb3vmw86',
      env: 'PHASE_BANNER_FEEDBACK_URL'
    }
  },
  root: {
    doc: 'Project root',
    format: String,
    default: path.resolve(dirname, '../..')
  },
  assetPath: {
    doc: 'Asset path',
    format: String,
    default: '/public',
    env: 'ASSET_PATH'
  },
  frontendBaseUrl: {
    doc: 'Browser-facing base URL (origin) of this frontend. Used to build the OAuth return URL and the post sign-out redirect URL.',
    format: String,
    default: 'http://localhost:3000',
    env: 'FRONTEND_BASE_URL'
  },
  isProduction: {
    doc: 'If this application running in the production environment',
    format: Boolean,
    default: isProduction
  },
  isDevelopment: {
    doc: 'If this application running in the development environment',
    format: Boolean,
    default: isDevelopment
  },
  isTest: {
    doc: 'If this application running in the test environment',
    format: Boolean,
    default: isTest
  },
  log: {
    enabled: {
      doc: 'Is logging enabled',
      format: Boolean,
      default: process.env.NODE_ENV !== 'test',
      env: 'LOG_ENABLED'
    },
    level: {
      doc: 'Logging level',
      format: ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'],
      default: 'info',
      env: 'LOG_LEVEL'
    },
    format: {
      doc: 'Format to output logs in.',
      format: ['ecs', 'pino-pretty'],
      default: isProduction ? 'ecs' : 'pino-pretty',
      env: 'LOG_FORMAT'
    },
    redact: {
      doc: 'Log paths to redact',
      format: Array,
      default: isProduction
        ? ['req.headers.authorization', 'req.headers.cookie', 'res.headers']
        : []
    },
    browserLogging: {
      enabled: {
        doc: 'Is browser logging enabled',
        format: Boolean,
        default: process.env.NODE_ENV !== 'test',
        env: 'BROWSER_LOGGING_ENABLED'
      },
      rateLimit: {
        points: {
          doc: 'Maximum browser log requests per IP/session within the duration window',
          format: Number,
          default: 10,
          env: 'BROWSER_LOGS_RATE_LIMIT_POINTS'
        },
        durationSeconds: {
          doc: 'Rate limit window duration in seconds',
          format: Number,
          default: 60,
          env: 'BROWSER_LOGS_RATE_LIMIT_DURATION_SECONDS'
        }
      }
    }
  },
  isSecureContextEnabled: {
    doc: 'Enable Secure Context',
    format: Boolean,
    default: isProduction,
    env: 'ENABLE_SECURE_CONTEXT'
  },
  isMetricsEnabled: {
    doc: 'Enable metrics reporting',
    format: Boolean,
    default: isProduction,
    env: 'ENABLE_METRICS'
  },
  session: {
    cache: {
      name: {
        doc: 'server side session cache name',
        format: String,
        default: 'session',
        env: 'SESSION_CACHE_NAME'
      },
      ttl: {
        doc: 'server side session cache ttl',
        format: Number,
        default: sessionTtlMs,
        env: 'SESSION_CACHE_TTL'
      }
    },
    cookie: {
      ttl: {
        doc: 'Session cookie ttl',
        format: Number,
        default: sessionTtlMs,
        env: 'SESSION_COOKIE_TTL'
      },
      password: {
        doc: 'session cookie password',
        format: String,
        default: 'the-password-must-be-at-least-32-characters-long',
        env: 'SESSION_COOKIE_PASSWORD',
        sensitive: true
      },
      secure: {
        doc: 'set secure flag on cookie',
        format: Boolean,
        default: isProduction,
        env: 'SESSION_COOKIE_SECURE'
      }
    }
  },
  sessionRateLimit: {
    maxRequestsPerSession: {
      doc: 'Maximum requests per session per hour for rate-limited endpoints (file upload, quote submit)',
      format: Number,
      default: isTest ? SESSION_RATE_LIMIT_MAX_TEST : SESSION_RATE_LIMIT_MAX,
      env: 'SESSION_RATE_LIMIT_MAX_REQUESTS'
    }
  },
  // None of them is set by an environment variable. There is no environment
  // switch, and no environment changes how long access lasts or how many
  // attempts an address gets, so the session above always outlasts access by
  // an hour.
  privateBeta: {
    accessRequired: {
      doc: 'Whether a page is shown only to someone who has entered an invited email address on the private beta access page. Off in tests, which switch it on for the tests of the gate',
      format: Boolean,
      default: !isTest
    },
    accessTtl: {
      doc: 'How long, in milliseconds, an invited email address gives access to the private beta. Every request starts the time again',
      format: Number,
      default: threeHoursMs
    },
    rateLimit: {
      points: {
        doc: 'Refused attempts to enter the private beta per IP address within one second, before the service answers with an error',
        format: Number,
        default: PRIVATE_BETA_RATE_LIMIT_POINTS
      }
    }
  },
  redis: {
    host: {
      doc: 'Redis cache host',
      format: String,
      default: '127.0.0.1',
      env: 'REDIS_HOST'
    },
    port: {
      doc: 'Redis cache port',
      format: String,
      default: isTest ? '6380' : '6379',
      env: 'REDIS_PORT'
    },
    username: {
      doc: 'Redis cache username',
      format: String,
      default: '',
      env: 'REDIS_USERNAME'
    },
    password: {
      doc: 'Redis cache password',
      format: '*',
      default: '',
      sensitive: true,
      env: 'REDIS_PASSWORD'
    },
    keyPrefix: {
      doc: 'Redis cache key prefix name used to isolate the cached results across multiple clients',
      format: String,
      default: 'nrf-frontend:',
      env: 'REDIS_KEY_PREFIX'
    },
    useSingleInstanceCache: {
      doc: 'Connect to a single instance of redis instead of a cluster.',
      format: Boolean,
      default: !isProduction,
      env: 'USE_SINGLE_INSTANCE_CACHE'
    },
    useTLS: {
      doc: 'Connect to redis using TLS',
      format: Boolean,
      default: isProduction,
      env: 'REDIS_TLS'
    }
  },
  nunjucks: {
    watch: {
      doc: 'Reload templates when they are changed.',
      format: Boolean,
      default: isDevelopment
    },
    noCache: {
      doc: 'Use a cache and recompile templates each time',
      format: Boolean,
      default: isDevelopment
    }
  },
  tracing: {
    header: {
      doc: 'Which header to track',
      format: String,
      default: 'x-cdp-request-id',
      env: 'TRACING_HEADER'
    }
  },
  defraId: {
    baseUrl: {
      doc: 'Base URL (origin) of the DEFRA Customer Identity B2C tenant. Used to build the well-known URL.',
      format: String,
      default: 'https://your-account.pre.cui.defra.gov.uk',
      env: 'DEFRA_ID_BASE_URL'
    },
    wellKnownPath: {
      doc: 'Path of the OIDC well-known configuration document, appended to defraId.baseUrl. Changes per environment/policy.',
      format: String,
      default:
        '/idphub/b2c/b2c_1a_cui_signupsignin/.well-known/openid-configuration',
      env: 'DEFRA_ID_WELL_KNOWN_PATH'
    },
    clientId: {
      doc: 'OAuth client ID',
      format: String,
      default: 'client-test',
      env: 'DEFRA_ID_CLIENT_ID'
    },
    clientSecret: {
      doc: 'OAuth client secret',
      format: String,
      default: 'test_value',
      sensitive: true,
      env: 'DEFRA_ID_CLIENT_SECRET'
    },
    serviceId: {
      doc: 'Service ID for DEFRA Identity',
      format: String,
      default: 'service-test',
      env: 'DEFRA_ID_SERVICE_ID'
    },
    scopes: {
      doc: 'Defra ID Scopes',
      format: Array,
      env: 'DEFRA_ID_SCOPES',
      default: ['openid', 'offline_access']
    },
    cspRedirectHosts: {
      doc: 'The Defra ID hosts that are redirected to before signin, for CSP form-action',
      format: Array,
      default: ['https://dcidmpreprod.b2clogin.com'],
      env: 'DEFRA_ID_REDIRECT_HOSTS'
    }
  },
  cookie: {
    password: {
      doc: 'Cookie encryption password (32+ characters)',
      format: String,
      default: 'your-secure-cookie-password-at-least-32-characters-long-abc123',
      sensitive: true,
      env: 'COOKIE_PASSWORD'
    },
    isSecure: {
      doc: 'Use secure cookies (HTTPS only)',
      format: Boolean,
      default: isProduction,
      env: 'COOKIE_IS_SECURE'
    }
  },
  backend: {
    apiUrl: {
      doc: 'Endpoint for the backend API service',
      format: String,
      nullable: true,
      default: 'http://localhost:4001',
      env: 'NRF_BACKEND_API_URL'
    },
    apiKey: {
      doc: 'Service-to-service x-api-key value sent on every outbound call to the backend',
      format: requireInProduction('BACKEND_API_KEY'),
      default: '',
      sensitive: true,
      env: 'BACKEND_API_KEY'
    },
    optional: {
      doc: 'When true, log backend connectivity failures as warnings instead of blocking startup',
      format: Boolean,
      default: false,
      env: 'NRF_BACKEND_OPTIONAL'
    }
  },
  adminApiKey: {
    doc: 'Inbound x-api-key required on /admin/* endpoints (sent by the admin-frontend)',
    format: requireInProduction('FRONTEND_API_KEY'),
    default: '',
    sensitive: true,
    env: 'FRONTEND_API_KEY'
  },
  map: {
    osApiKey: {
      doc: 'Ordnance Survey Vector Tile API key for the OS Vector Tile API base map.',
      format: String,
      default: '',
      sensitive: true,
      env: 'OS_API_KEY'
    },
    impactAssessorLayers: {
      doc: 'Comma-separated list of impact assessor tile layer params shown in the Layers panel.',
      format: String,
      default:
        'edp_boundaries,lpa_boundaries,nn_catchments,subcatchments,wwtw_catchments',
      env: 'IMPACT_ASSESSOR_LAYERS'
    },
    defaultStyleUrl: {
      doc: 'Default map style URL used by boundary map pages.',
      format: String,
      default: '/public/data/vts/OS_VTS_3857_Outdoor.json',
      env: 'MAP_DEFAULT_STYLE_URL'
    },
    tileRedisCacheTtlSeconds: {
      doc: 'Time-to-live, in seconds, for cached vector tiles stored in Redis.',
      format: Number,
      default: thirtyDaysSeconds,
      env: 'MAP_TILE_REDIS_CACHE_TTL_SECONDS'
    },
    tileCacheControlMaxAge: {
      doc: 'max-age, in seconds, sent on the Cache-Control header for EDP tile responses. Kept short so that browsers pick up new boundaries soon after they are published.',
      format: Number,
      default: fiveMinutesSeconds,
      env: 'MAP_TILE_CACHE_CONTROL_MAX_AGE'
    },
    seaMaskUpstreamTimeoutMs: {
      doc: 'How long, in milliseconds, the sea mask waits for an Ordnance Survey tile before serving an empty tile.',
      format: Number,
      default: isTest ? 100 : fiveSecondsMs,
      env: 'MAP_SEA_MASK_UPSTREAM_TIMEOUT_MS'
    },
    seaMaskRedisCacheTtlSeconds: {
      doc: 'Time-to-live, in seconds, for sea mask tiles cached in Redis. Kept short because the mask is derived from Ordnance Survey data, which may only be stored temporarily.',
      format: Number,
      default: oneDaySeconds,
      env: 'MAP_SEA_MASK_REDIS_CACHE_TTL_SECONDS'
    },
    aerialTileCacheControlMaxAge: {
      doc: 'max-age, in seconds, sent on the Cache-Control header for aerial imagery responses.',
      format: Number,
      default: thirtyDaysSeconds,
      env: 'MAP_AERIAL_TILE_CACHE_CONTROL_MAX_AGE'
    },
    aerialStaleWhileRevalidateSeconds: {
      doc: 'How long, in seconds, a browser may show expired aerial imagery while it fetches a new copy.',
      format: Number,
      default: thirtyDaysSeconds,
      env: 'MAP_AERIAL_STALE_WHILE_REVALIDATE_SECONDS'
    },
    osTileCacheControlMaxAge: {
      doc: 'max-age, in seconds, sent on the Cache-Control header for sea mask tiles, and for Ordnance Survey base map responses when Ordnance Survey sends no max-age or Expires.',
      format: Number,
      default: oneDaySeconds,
      env: 'MAP_OS_TILE_CACHE_CONTROL_MAX_AGE'
    },
    osStaleWhileRevalidateSeconds: {
      doc: 'How long, in seconds, a browser may show expired Ordnance Survey base map and sea mask tiles while it fetches a new copy.',
      format: Number,
      default: oneWeekSeconds,
      env: 'MAP_OS_STALE_WHILE_REVALIDATE_SECONDS'
    }
  },
  impactAssessor: {
    baseUrl: {
      doc: 'Base URL for the impact assessor API (map tiles, boundary validation, levy recalculation).',
      format: String,
      default: 'http://localhost:8085',
      env: 'IMPACT_ASSESSOR_BASE_URL'
    },
    apiKey: {
      doc: 'Service-to-service x-api-key value sent on every outbound call to the impact assessor.',
      format: requireInProduction('IMPACT_ASSESSOR_API_KEY'),
      default: '',
      sensitive: true,
      env: 'IMPACT_ASSESSOR_API_KEY'
    }
  },
  gtmId: {
    doc: 'Google Tag Manager container ID (e.g. GTM-XXXXXXX)',
    format: String,
    nullable: true,
    default: null,
    env: 'GTM_ID'
  },
  cdpEnvironment: {
    doc: 'The CDP environment the app is running in',
    format: [
      'local',
      'infra-dev',
      'management',
      'dev',
      'test',
      'perf-test',
      'ext-test',
      'prod'
    ],
    default: 'local',
    env: 'ENVIRONMENT'
  },
  cdpUploader: {
    url: {
      doc: 'Browser-facing base URL for the CDP uploader form action. Required locally where the frontend and uploader are on different origins. Not needed in CDP cloud where the platform proxy routes /upload-and-scan/* requests.',
      format: String,
      default: null,
      nullable: true,
      env: 'CDP_UPLOADER_URL'
    }
  }
})

config.validate({ allowed: 'strict' })
