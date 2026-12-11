import { getResponseAndCookie } from './get-response-and-cookie.js'

const signedOutPath = '/login/signed-out'

/**
 * Signs out the way a browser does: the sign-out request redirects to Defra
 * ID's end session endpoint, and Defra ID then sends the browser back to the
 * sign-out callback with the state it was given.
 * @param {object} params
 * @param {import('@hapi/hapi').Server} params.server
 * @param {string | null} [params.cookie] - the signed-in session cookie
 * @param {string} [params.signOutUrl] - the sign-out URL to request, with any query
 * @returns {Promise<{ endSessionUrl: URL, response: import('@hapi/hapi').Response, cookie: string | null }>} the end session URL redirected to, and the sign-out callback's response and cookie
 */
export const signOutThroughDefraId = async ({
  server,
  cookie,
  signOutUrl = '/auth/sign-out'
}) => {
  const signingOut = await getResponseAndCookie({
    server,
    requestUrl: signOutUrl,
    cookie
  })
  const endSessionUrl = new URL(signingOut.response.headers.location)

  const callback = await getResponseAndCookie({
    server,
    requestUrl: `${signedOutPath}?state=${endSessionUrl.searchParams.get('state')}`,
    cookie: signingOut.cookie
  })

  return { endSessionUrl, ...callback }
}
