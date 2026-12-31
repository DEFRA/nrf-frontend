import { getResponseAndCookie } from './get-response-and-cookie.js'
import { mergeCookies } from './merge-cookies.js'

const signedOutPath = '/login/signed-out'

/**
 * The sign-out fields a form posts to Defra ID.
 * @typedef {object} SignOutFormData
 * @property {string} [id_token_hint]
 * @property {string} [post_logout_redirect_uri]
 * @property {string} [state]
 */

/**
 * Each response in the sign-out, and the cookies after it.
 * @typedef {object} SignOutResult
 * @property {import('@hapi/hapi').Response} signingOut
 * @property {import('@hapi/hapi').Response} response
 * @property {string | null} cookie
 */

/**
 * Signs out the way a browser does: posts a sign-out form, which redirects to
 * Defra ID's end session endpoint, and Defra ID then sends the browser back to
 * the sign-out callback with the state the form gave it.
 * @param {object} params
 * @param {import('@hapi/hapi').Server} params.server
 * @param {string | null} [params.cookie] - the signed-in session cookie
 * @param {string} [params.signOutUrl] - the URL the form posts to, with any query
 * @param {Record<string, string | undefined>} [params.formData] - the posted form, sign-out fields included
 * @returns {Promise<SignOutResult>} the posted form's response, and the sign-out callback's response and cookie
 */
export const signOutThroughDefraId = async ({
  server,
  cookie,
  signOutUrl = '/auth/sign-out',
  formData = {}
}) => {
  const signingOut = await server.inject({
    method: 'POST',
    url: signOutUrl,
    payload: formData,
    headers: cookie ? { cookie } : {}
  })

  const callback = await getResponseAndCookie({
    server,
    requestUrl: `${signedOutPath}?state=${encodeURIComponent(formData.state ?? '')}`,
    cookie: mergeCookies(cookie, signingOut.headers['set-cookie'])
  })

  return { signingOut, ...callback }
}
