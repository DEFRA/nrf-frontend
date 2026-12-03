import { getResponseAndCookie } from './get-response-and-cookie.js'

const signOutPath = '/auth/sign-out'
const signedOutPath = '/login/signed-out'

/**
 * A sign-out followed to the redirect Defra ID makes back to the service once
 * it has signed the user out, the way a browser follows it.
 * @typedef {object} SignOutRoundTrip
 * @property {import('./get-response-and-cookie.js').ResponseWithCookie} signedOut - the service's sign-out
 * @property {URL} endSessionUrl - where the service sent the browser on Defra ID
 * @property {import('./get-response-and-cookie.js').ResponseWithCookie} callback - the service's signed-out page, reached with the state Defra ID echoes
 */

/**
 * Follows a sign-out up to the signed-out callback. Defra ID itself is not
 * called: the end session URL the service redirects to is read for the
 * callback address and state it carries.
 * @param {object} params
 * @param {import('@hapi/hapi').Server} params.server
 * @param {string} params.cookie - the session of a signed-in user
 * @returns {Promise<SignOutRoundTrip>}
 */
export const followSignOut = async ({ server, cookie }) => {
  const signedOut = await getResponseAndCookie({
    server,
    requestUrl: signOutPath,
    cookie
  })
  const endSessionUrl = new URL(signedOut.response.headers.location)
  const state = endSessionUrl.searchParams.get('state')
  const callback = await getResponseAndCookie({
    server,
    requestUrl: `${signedOutPath}?state=${state}`,
    cookie: signedOut.cookie
  })

  return { signedOut, endSessionUrl, callback }
}
