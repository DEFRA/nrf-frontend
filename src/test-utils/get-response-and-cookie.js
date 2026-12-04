import { getResponse } from './get-response.js'
import { mergeCookies } from './merge-cookies.js'

/**
 * A response with the session cookie after it, ready for the next request of
 * a chain.
 * @typedef {object} ResponseWithCookie
 * @property {import('@hapi/hapi').Response} response
 * @property {string | null} cookie
 */

/**
 * A GET for a chain of redirects. `server.inject` stops at each redirect, so
 * this returns the response together with the session cookie it set.
 * @param {object} params
 * @param {import('@hapi/hapi').Server} params.server
 * @param {string} params.requestUrl
 * @param {string} [params.cookie]
 * @returns {Promise<ResponseWithCookie>}
 */
export const getResponseAndCookie = async ({ server, requestUrl, cookie }) => {
  const response = await getResponse({ server, requestUrl, cookie })

  return {
    response,
    cookie: mergeCookies(cookie, response.headers['set-cookie'])
  }
}
