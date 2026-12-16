import { describe, it, expect, afterEach, beforeAll, beforeEach } from 'vitest'
import { http, HttpResponse } from 'msw'

import { config } from '../../config/config.js'
import { setupSignedInTestServer } from '../../test-utils/setup-signed-in-test-server.js'
import { getResponseAndCookie } from '../../test-utils/get-response-and-cookie.js'
import { mergeCookies } from '../../test-utils/merge-cookies.js'
import { signOutThroughDefraId } from '../../test-utils/sign-out-through-defra-id.js'
import { readHeaderSignOutForm } from '../../test-utils/get-sign-out-form-data.js'
import { defraIdEndSessionEndpoint } from '../../test-utils/defra-id-sign-in-handlers.js'
import { signedOutCallbackUrl } from '../../test-utils/fixtures/sign-out.js'
import { unsafeRedirectUrls } from '../../test-utils/fixtures/unsafe-redirect-urls.js'
import { staleJourneySession } from '../../test-utils/fixtures/session.js'
import { fullQuote } from '../../test-utils/fixtures/quote.js'
import { recalculatedLevy } from '../../test-utils/fixtures/levy.js'
import { magicLinkToken } from '../../test-utils/fixtures/magic-link-token.js'
import {
  observeJourneySessionKeys,
  seedSessionKeysWith
} from '../../test-utils/journey-session-keys.js'
import { resetOidcConfigCache } from './get-oidc-config.js'

const enterAddressPath = '/request-to-use/enter-address'
const startPath = '/manage/start-page'
const wellKnownUrl = new URL(
  config.get('defraId.wellKnownPath'),
  config.get('defraId.baseUrl')
).toString()

// Answers saved in every journey, with enough of a request to use for the
// enter address page, which shows the sign out button
const everyJourneySession = {
  ...staleJourneySession,
  requestToUse: { nrlReference: fullQuote.reference, levy: recalculatedLevy },
  expiredLink: { reference: fullQuote.reference, token: magicLinkToken }
}

describe('Signing out and returning to a page', () => {
  const { getServer, signIn, mswServer } = setupSignedInTestServer()
  let seededSession = null
  let getSessionKeys

  beforeAll(() => {
    seedSessionKeysWith({
      server: getServer(),
      getSession: () => seededSession
    })
    getSessionKeys = observeJourneySessionKeys(getServer())
  })

  beforeEach(() => {
    seededSession = everyJourneySession
  })

  afterEach(() => {
    config.set('defraId.signOutWithPost', true)
    resetOidcConfigCache()
  })

  const get = (requestUrl, cookie) =>
    getResponseAndCookie({ server: getServer(), requestUrl, cookie })

  // Signs in and reads the sign-out form from the header of a signed-in page
  const signInAndReadSignOutForm = async () => {
    const { cookie } = await signIn()
    const signOutForm = await readHeaderSignOutForm({
      server: getServer(),
      cookie,
      requestUrl: enterAddressPath
    })
    return { cookie, ...signOutForm }
  }

  const signOutAndReturn = async (redirectTo) => {
    const { cookie, formData } = await signInAndReadSignOutForm()
    return signOutThroughDefraId({
      server: getServer(),
      cookie,
      signOutUrl: redirectTo
        ? `/auth/sign-out?redirectTo=${encodeURIComponent(redirectTo)}`
        : undefined,
      formData
    })
  }

  it('puts the sign-out fields in a form posted to the service', async () => {
    const { form, formData } = await signInAndReadSignOutForm()

    expect(form).toHaveAttribute('method', 'post')
    expect(form).toHaveAttribute('action', '/auth/sign-out')
    expect(formData).toEqual({
      id_token_hint: expect.any(String),
      post_logout_redirect_uri: signedOutCallbackUrl,
      state: expect.any(String)
    })
  })

  it('sends the form on to Defra ID with a 307, so the browser posts it there', async () => {
    const { signingOut } = await signOutAndReturn(enterAddressPath)

    expect(signingOut.statusCode).toBe(307)
    expect(signingOut.headers.location).toBe(defraIdEndSessionEndpoint)
  })

  it('clears the CSRF cookie, as the token in a posted form goes on to Defra ID', async () => {
    const { signingOut } = await signOutAndReturn(enterAddressPath)

    expect(signingOut.headers['set-cookie']).toEqual(
      expect.arrayContaining([expect.stringMatching(/^csrfToken=;/)])
    )
  })

  it('puts the sign-out fields in the end session URL when signing out with a GET, for the Defra ID stub', async () => {
    config.set('defraId.signOutWithPost', false)
    const { cookie, formData } = await signInAndReadSignOutForm()

    const { signingOut } = await signOutThroughDefraId({
      server: getServer(),
      cookie,
      formData
    })

    expect(signingOut.statusCode).toBe(303)
    const endSessionUrl = new URL(signingOut.headers.location)
    expect(`${endSessionUrl.origin}${endSessionUrl.pathname}`).toBe(
      defraIdEndSessionEndpoint
    )
    expect(Object.fromEntries(endSessionUrl.searchParams)).toEqual(formData)
  })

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
    const { cookie, formData } = await signInAndReadSignOutForm()
    const signingOut = await getServer().inject({
      method: 'POST',
      url: `/auth/sign-out?redirectTo=${encodeURIComponent(enterAddressPath)}`,
      payload: formData,
      headers: { cookie }
    })

    const { response } = await signIn({
      cookie: mergeCookies(cookie, signingOut.headers['set-cookie'])
    })

    expect(response.headers.location).toBe(startPath)
  })

  it('signs the user out of the service only, and goes to the start page, when the end session endpoint cannot be found', async () => {
    const { cookie, formData } = await signInAndReadSignOutForm()
    resetOidcConfigCache()
    mswServer.use(http.get(wellKnownUrl, () => HttpResponse.error()))

    const { signingOut, cookie: signedOutCookie } = await signOutThroughDefraId(
      {
        server: getServer(),
        cookie,
        formData
      }
    )

    expect(signingOut.statusCode).toBe(303)
    expect(signingOut.headers.location).toBe(startPath)
    const { response } = await get(enterAddressPath, signedOutCookie)
    expect(response.headers.location).toBe('/auth/sign-in')
  })

  it('clears the answers of every journey', async () => {
    const { cookie, formData } = await signInAndReadSignOutForm()
    expect(getSessionKeys()).toEqual(
      expect.objectContaining({ quote: everyJourneySession.quote })
    )
    seededSession = null

    await signOutThroughDefraId({ server: getServer(), cookie, formData })

    expect(getSessionKeys()).toEqual({})
  })

  it('clears the answers of every journey for a user whose session has already ended', async () => {
    const { cookie } = await get(startPath)
    seededSession = null

    const { signingOut } = await signOutThroughDefraId({
      server: getServer(),
      cookie
    })

    expect(signingOut.headers.location).toBe(startPath)
    expect(getSessionKeys()).toEqual({})
  })

  it('sends a signed-out visitor to the start page', async () => {
    const { signingOut } = await signOutThroughDefraId({ server: getServer() })

    expect(signingOut.statusCode).toBe(303)
    expect(signingOut.headers.location).toBe(startPath)
  })

  it('rejects a sign-out form with fields Defra ID does not take', async () => {
    const { cookie, formData } = await signInAndReadSignOutForm()

    const { signingOut } = await signOutThroughDefraId({
      server: getServer(),
      cookie,
      formData: { ...formData, checkEmail: 'continue' }
    })

    expect(signingOut.statusCode).toBe(400)
  })
})
