import crumb from '@hapi/crumb'

import { config } from '../../../config/config.js'
import { AUTH_SIGN_OUT_PATH } from '../../auth/auth-urls.js'

// @hapi/crumb still runs generate() on routes that opt out via
// plugins.crumb: false (autoGenerate applies regardless), and since those
// routes never read the existing cookie into request.plugins.crumb, it
// looks unset and a brand new crumb is minted — silently invalidating the
// real cookie the client is still holding. Using skip() bypasses crumb's
// cookie read/generate logic entirely for that route, avoiding the clobber.
// The sign-out form is posted on to Defra ID, so it carries no CSRF token to
// leak there. The SameSite=Lax session cookie already keeps a cross-site post
// from signing anyone out.
const NO_CRUMB_PATHS = new Set(['/api/browser-logs', AUTH_SIGN_OUT_PATH])

export const CSRF_COOKIE_NAME = 'csrfToken'
export const CSRF_TOKEN_LENGTH = 43

/**
 * The crumb plugin, with its cookie settings read from config when called.
 * @returns {import('@hapi/hapi').ServerRegisterPluginObject<unknown>} The plugin to register (@hapi/crumb has no type definitions)
 */
export const getCsrf = () => ({
  plugin: crumb,
  options: {
    key: CSRF_COOKIE_NAME,
    size: CSRF_TOKEN_LENGTH,
    cookieOptions: {
      isSecure: config.get('isProduction'),
      // Hapi defaults to Strict, which drops the cookie on navigations from an
      // email link, so each open mints a new token and invalidates the form
      // in any earlier tab. Lax still withholds it from cross-site POSTs.
      isSameSite: 'Lax'
    },
    skip: (request) => config.get('isTest') || NO_CRUMB_PATHS.has(request.path)
  }
})
