import { setupSignedInTestServer } from '../../test-utils/setup-signed-in-test-server.js'
import { getResponse } from '../../test-utils/get-response.js'
import { mergeCookies } from '../../test-utils/merge-cookies.js'
import { singleOrgEmployeeClaims } from '../../test-utils/fixtures/defra-id-org-claims.js'

const signInAgainPath =
  '/auth/sign-in-again?redirectTo=%2Frequest-to-use%2Fenter-address'
const signOutPath = '/auth/sign-out'
const signedOutPath = '/login/signed-out'
const signInPath = '/auth/sign-in'
const startPath = '/manage/start-page'

describe('Sign in again', () => {
  const { getServer, signIn } = setupSignedInTestServer()

  // A GET that keeps the latest session cookie, for a chain of redirects
  const get = async (requestUrl, cookie) => {
    const response = await getResponse({
      server: getServer(),
      requestUrl,
      cookie
    })
    return {
      response,
      cookie: mergeCookies(cookie, response.headers['set-cookie'])
    }
  }

  // The redirect Defra ID makes once it has signed the user out
  const followSignOut = async (signedOut) => {
    const endSessionUrl = new URL(signedOut.response.headers.location)
    return get(
      `${signedOutPath}?state=${endSessionUrl.searchParams.get('state')}`,
      signedOut.cookie
    )
  }

  it('should send a signed-out visitor to the start page', async () => {
    const { response } = await get(signInAgainPath)

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe(startPath)
  })

  it('should sign the user out and then send them to sign in', async () => {
    const { cookie } = await signIn({ claims: singleOrgEmployeeClaims })

    const again = await get(signInAgainPath, cookie)
    expect(again.response.statusCode).toBe(302)
    expect(again.response.headers.location).toBe(signOutPath)

    const signedOut = await get(signOutPath, again.cookie)
    expect(signedOut.response.statusCode).toBe(302)

    const callback = await followSignOut(signedOut)
    expect(callback.response.statusCode).toBe(302)
    expect(callback.response.headers.location).toBe(signInPath)
  })

  it('should send the user to the start page after an ordinary sign out', async () => {
    const { cookie } = await signIn({ claims: singleOrgEmployeeClaims })

    const signedOut = await get(signOutPath, cookie)
    const callback = await followSignOut(signedOut)

    expect(callback.response.statusCode).toBe(302)
    expect(callback.response.headers.location).toBe(startPath)
  })
})
