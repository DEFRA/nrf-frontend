import { setupSignedInTestServer } from '../../test-utils/setup-signed-in-test-server.js'
import { getResponseAndCookie } from '../../test-utils/get-response-and-cookie.js'
import { singleOrgEmployeeClaims } from '../../test-utils/fixtures/defra-id-org-claims.js'
import { unsafeRedirectUrls } from '../../test-utils/fixtures/unsafe-redirect-urls.js'

const enterAddressPath = '/request-to-use/enter-address'
const signInAgainPath = '/auth/sign-in-again'
const signInWithPromptPath = '/auth/sign-in?sign-in-again=true'
const startPath = '/manage/start-page'
const returnToEnterAddress = `?redirectTo=${encodeURIComponent(enterAddressPath)}`

describe('Sign in again', () => {
  const { getServer, signIn } = setupSignedInTestServer()
  const get = (requestUrl, cookie) =>
    getResponseAndCookie({ server: getServer(), requestUrl, cookie })

  it('should start a sign-in that asks Defra ID to show its sign-in screen again', async () => {
    const { cookie } = await signIn({ claims: singleOrgEmployeeClaims })

    const again = await get(`${signInAgainPath}${returnToEnterAddress}`, cookie)
    expect(again.response.statusCode).toBe(302)
    expect(again.response.headers.location).toBe(signInWithPromptPath)

    const authorize = await get(signInWithPromptPath, again.cookie)
    expect(
      new URL(authorize.response.headers.location).searchParams.get('prompt')
    ).toBe('login')
  })

  it('should bring the user back to the page it was given', async () => {
    const { cookie } = await signIn({ claims: singleOrgEmployeeClaims })

    const again = await get(`${signInAgainPath}${returnToEnterAddress}`, cookie)
    const { response } = await signIn({
      cookie: again.cookie,
      signInUrl: signInWithPromptPath
    })

    expect(response.headers.location).toBe(enterAddressPath)
  })

  it('should keep the user signed in when they turn back from Defra ID', async () => {
    const { cookie } = await signIn({ claims: singleOrgEmployeeClaims })

    const again = await get(`${signInAgainPath}${returnToEnterAddress}`, cookie)
    const whereTheyWere = await get(enterAddressPath, again.cookie)

    expect(whereTheyWere.response.statusCode).toBe(200)
  })

  it.each([
    ...unsafeRedirectUrls.map(([kind, url]) => [kind, encodeURIComponent(url)]),
    ['no return page', '']
  ])(
    'should send a visitor who gives %s to the start page',
    async (_, redirectTo) => {
      const again = await get(`${signInAgainPath}?redirectTo=${redirectTo}`)

      const { response } = await signIn({
        cookie: again.cookie,
        signInUrl: signInWithPromptPath
      })

      expect(response.headers.location).toBe(startPath)
    }
  )
})
