import { describe, it, expect } from 'vitest'

import { setupSignedInTestServer } from '../../test-utils/setup-signed-in-test-server.js'
import { getResponseAndCookie } from '../../test-utils/get-response-and-cookie.js'
import { signOutThroughDefraId } from '../../test-utils/sign-out-through-defra-id.js'
import { unsafeRedirectUrls } from '../../test-utils/fixtures/unsafe-redirect-urls.js'

const enterAddressPath = '/request-to-use/enter-address'
const startPath = '/manage/start-page'

describe('Signing out and returning to a page', () => {
  const { getServer, signIn } = setupSignedInTestServer()

  const get = (requestUrl, cookie) =>
    getResponseAndCookie({ server: getServer(), requestUrl, cookie })

  const signOutAndReturn = async (redirectTo) => {
    const { cookie } = await signIn()
    return signOutThroughDefraId({
      server: getServer(),
      cookie,
      signOutUrl: redirectTo
        ? `/auth/sign-out?redirectTo=${encodeURIComponent(redirectTo)}`
        : undefined
    })
  }

  it('brings the user back to the page they were on', async () => {
    const { response } = await signOutAndReturn(enterAddressPath)

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe(enterAddressPath)
  })

  it('leaves the user signed out, so a protected page asks them to sign in', async () => {
    const { cookie } = await signOutAndReturn(enterAddressPath)

    const { response } = await get(enterAddressPath, cookie)

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe('/auth/sign-in')
  })

  it.each(unsafeRedirectUrls)(
    'sends the user to the start page instead of %s',
    async (_, redirectTo) => {
      const { response } = await signOutAndReturn(redirectTo)

      expect(response.headers.location).toBe(startPath)
    }
  )

  it('sends the user to the start page when no page was given', async () => {
    const { response } = await signOutAndReturn()

    expect(response.headers.location).toBe(startPath)
  })

  it('does not send a later sign-in to the page after the user turned back at Defra ID', async () => {
    const { cookie } = await signIn()
    const signingOut = await get(
      `/auth/sign-out?redirectTo=${encodeURIComponent(enterAddressPath)}`,
      cookie
    )

    const { response } = await signIn({ cookie: signingOut.cookie })

    expect(response.headers.location).toBe(startPath)
  })
})
