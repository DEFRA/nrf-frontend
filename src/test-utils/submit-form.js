import { JSDOM } from 'jsdom'
import { mergeCookies } from './merge-cookies.js'

/**
 * What submitting a form gives back for the requests that follow.
 * @typedef {object} SubmitFormResult
 * @property {import('@hapi/hapi').ServerInjectResponse} response
 * @property {Document} document the page of the response
 * @property {string | null} cookie the browser's cookies after the response
 */

/**
 * Posts a form, as the browser would, and gives the response with the page it
 * returned and the browser's cookies after it.
 * @param {{ requestUrl: string, server: import('@hapi/hapi').Server, formData: Record<string, unknown>, cookie?: string | null, headers?: Record<string, string> }} params headers: any other request headers, such as the client address a proxy forwards
 * @returns {Promise<SubmitFormResult>}
 */
export const submitForm = async ({
  requestUrl,
  server,
  formData,
  cookie,
  headers = {}
}) => {
  const response = await server.inject({
    method: 'POST',
    url: requestUrl,
    payload: formData,
    headers: { ...(cookie ? { cookie } : {}), ...headers }
  })
  const { document } = new JSDOM(response.result).window
  const responseCookie = mergeCookies(cookie, response.headers['set-cookie'])
  return { response, document, cookie: responseCookie }
}
