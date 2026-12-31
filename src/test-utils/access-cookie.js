import { cookieHeadersIn } from './cookie-headers.js'
import { accessCookieName } from './fixtures/private-beta.js'

/**
 * @param {import('@hapi/hapi').ServerInjectResponse} response
 * @returns {string[]} the Set-Cookie headers of the response that set or clear the access cookie
 */
export const accessCookieHeadersIn = (response) =>
  cookieHeadersIn({ response, name: accessCookieName })
