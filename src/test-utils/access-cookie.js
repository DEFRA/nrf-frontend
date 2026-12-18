import { accessCookieName } from './fixtures/private-beta.js'

/**
 * @param {import('@hapi/hapi').ServerInjectResponse} response
 * @returns {string[]} the Set-Cookie headers of the response that set or clear the access cookie
 */
export const accessCookieHeadersIn = (response) =>
  (response.headers['set-cookie'] ?? []).filter((header) =>
    header.startsWith(`${accessCookieName}=`)
  )
