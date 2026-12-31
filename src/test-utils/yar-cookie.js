import { config } from '../config/config.js'
import { cookieHeadersIn } from './cookie-headers.js'

/**
 * Extracts the encrypted session cookie value from a response, so it can be
 * carried into subsequent server.inject requests. Returns an empty string when
 * the response sets no session cookie.
 * @param {import('@hapi/hapi').Response} response - Hapi injected response
 */
export function getYarCookie(response) {
  const [yarCookieHeader] = cookieHeadersIn({
    response,
    name: config.get('session.cache.name')
  })

  return yarCookieHeader?.split(';')[0] ?? ''
}
