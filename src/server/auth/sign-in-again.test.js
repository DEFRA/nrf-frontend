import { setupSignedInTestServer } from '../../test-utils/setup-signed-in-test-server.js'
import { getResponseAndCookie } from '../../test-utils/get-response-and-cookie.js'
import { followSignOut } from '../../test-utils/follow-sign-out.js'
import { singleOrgEmployeeClaims } from '../../test-utils/fixtures/defra-id-org-claims.js'

const signInAgainPath =
  '/auth/sign-in-again?redirectTo=%2Frequest-to-use%2Fenter-address'
const signOutPath = '/auth/sign-out'
const signInPath = '/auth/sign-in'
const enterAddressPath = '/request-to-use/enter-address'
const startPath = '/manage/start-page'

describe('Sign in again', () => {
  const { getServer, signIn } = setupSignedInTestServer()

  it('should send a signed-out visitor to the start page', async () => {
    const { response } = await getResponseAndCookie({
      server: getServer(),
      requestUrl: signInAgainPath
    })

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe(startPath)
  })

  it('should sign the user out and then send them to sign in', async () => {
    const { cookie } = await signIn({ claims: singleOrgEmployeeClaims })

    const again = await getResponseAndCookie({
      server: getServer(),
      requestUrl: signInAgainPath,
      cookie
    })
    expect(again.response.statusCode).toBe(302)
    expect(again.response.headers.location).toBe(signOutPath)

    const { signedOut, callback } = await followSignOut({
      server: getServer(),
      cookie: again.cookie
    })
    expect(signedOut.response.statusCode).toBe(302)
    expect(callback.response.statusCode).toBe(302)
    expect(callback.response.headers.location).toBe(signInPath)
  })

  it('should send the user to the start page after an ordinary sign out that follows a sign in again the user turned back from', async () => {
    const { cookie } = await signIn({ claims: singleOrgEmployeeClaims })

    // The service has signed the user out when it sends them to Defra ID
    const again = await getResponseAndCookie({
      server: getServer(),
      requestUrl: signInAgainPath,
      cookie
    })
    const turnedBack = await getResponseAndCookie({
      server: getServer(),
      requestUrl: signOutPath,
      cookie: again.cookie
    })

    // Back in the service later, the user signs in the ordinary way, then out
    const challenge = await getResponseAndCookie({
      server: getServer(),
      requestUrl: enterAddressPath,
      cookie: turnedBack.cookie
    })
    const { cookie: signedInAgain } = await signIn({
      cookie: challenge.cookie
    })
    const { callback } = await followSignOut({
      server: getServer(),
      cookie: signedInAgain
    })

    expect(callback.response.statusCode).toBe(302)
    expect(callback.response.headers.location).toBe(startPath)
  })

  it('should send the user to the start page after an ordinary sign out', async () => {
    const { cookie } = await signIn({ claims: singleOrgEmployeeClaims })

    const { callback } = await followSignOut({
      server: getServer(),
      cookie
    })

    expect(callback.response.statusCode).toBe(302)
    expect(callback.response.headers.location).toBe(startPath)
  })
})
