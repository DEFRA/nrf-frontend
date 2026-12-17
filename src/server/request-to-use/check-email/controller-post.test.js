import { getByRole } from '@testing-library/dom'
import { JSDOM } from 'jsdom'
import { http, HttpResponse } from 'msw'

import { config } from '../../../config/config.js'
import { setupSignedInTestServer } from '../../../test-utils/setup-signed-in-test-server.js'
import { seedRequestToUseSessionWith } from '../../../test-utils/setup-seeded-request-to-use-server.js'
import { observeJourneySessionKeys } from '../../../test-utils/journey-session-keys.js'
import { getResponseAndCookie } from '../../../test-utils/get-response-and-cookie.js'
import { getSignOutFormData } from '../../../test-utils/get-sign-out-form-data.js'
import { submitForm } from '../../../test-utils/submit-form.js'
import { withCompleteQuoteSession } from '../../../test-utils/with-complete-quote-session.js'
import { withCsrfCheck } from '../../../test-utils/with-csrf-check.js'
import { defraIdEndSessionEndpoint } from '../../../test-utils/defra-id-sign-in-handlers.js'
import { otherEmailEmployeeClaims } from '../../../test-utils/fixtures/defra-id-org-claims.js'
import { acceptedRequest } from '../../../test-utils/fixtures/check-your-answers-sessions.js'
import { resetOidcConfigCache } from '../../auth/get-oidc-config.js'

const pagePath = '/request-to-use/check-email'
const enterAddressPath = '/request-to-use/enter-address'
const startPath = '/manage/start-page'
const continueAnswer = 'continue'
const signInAgainAnswer = 'different-email'
const wellKnownUrl = new URL(
  config.get('defraId.wellKnownPath'),
  config.get('defraId.baseUrl')
).toString()

const { getServer, signIn, mswServer } = setupSignedInTestServer()

let seededSession = null
let getSessionKeys
beforeAll(() => {
  seedRequestToUseSessionWith(getServer(), () => seededSession)
  getSessionKeys = observeJourneySessionKeys(getServer())
})

afterEach(() => {
  seededSession = null
  resetOidcConfigCache()
})

// Signs in, with an email address other than the quote's, over the answers
// the journey has saved by the time the check is reached
const signInWithOtherEmail = async () => {
  seededSession = acceptedRequest
  const { cookie } = await signIn({
    claims: otherEmailEmployeeClaims,
    cookie: await withCompleteQuoteSession(getServer())
  })
  return cookie
}

// Loads the page and reads what its form posts besides the answer
const readForm = async (cookie) => {
  const page = await getResponseAndCookie({
    server: getServer(),
    requestUrl: pagePath,
    cookie
  })
  const { document } = new JSDOM(page.response.result).window
  const form = getByRole(document, 'button', { name: 'Continue' }).closest(
    'form'
  )
  return {
    cookie: page.cookie,
    csrfToken: form.querySelector('input[name="csrfToken"]').value,
    signOutFields: getSignOutFormData(form)
  }
}

const post = (formData, cookie) =>
  submitForm({ requestUrl: pagePath, server: getServer(), formData, cookie })

describe('check email post controller', () => {
  it('goes on to the enter address page when the user continues', async () => {
    const { response } = await post(
      { checkEmail: continueAnswer },
      await signInWithOtherEmail()
    )

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(enterAddressPath)
  })

  it('sends the sign-out fields on to Defra ID when the user signs in again', async () => {
    const { cookie, signOutFields } = await readForm(
      await signInWithOtherEmail()
    )

    const { response } = await post(
      { checkEmail: signInAgainAnswer, ...signOutFields },
      cookie
    )

    expect(response.statusCode).toBe(307)
    expect(response.headers.location).toBe(defraIdEndSessionEndpoint)
  })

  it('signs the user out of the service only, keeping the journey answers, when the end session endpoint cannot be found', async () => {
    const { cookie, signOutFields } = await readForm(
      await signInWithOtherEmail()
    )
    seededSession = null
    resetOidcConfigCache()
    mswServer.use(http.get(wellKnownUrl, () => HttpResponse.error()))

    const { response } = await post(
      { checkEmail: signInAgainAnswer, ...signOutFields },
      cookie
    )

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(startPath)
    expect(getSessionKeys()).toEqual(
      expect.objectContaining({
        quote: expect.any(Object),
        requestToUse: expect.objectContaining({
          nrlReference: acceptedRequest.nrlReference
        })
      })
    )
  })

  it.each([
    { scenario: 'with', status: 307, withToken: true },
    { scenario: 'without', status: 403, withToken: false }
  ])(
    'answers $status to a request to sign in again $scenario a CSRF token',
    async ({ status, withToken }) => {
      const signedIn = await signInWithOtherEmail()

      const { response } = await withCsrfCheck(async () => {
        const { cookie, csrfToken, signOutFields } = await readForm(signedIn)
        return post(
          {
            checkEmail: signInAgainAnswer,
            ...signOutFields,
            ...(withToken ? { csrfToken } : {})
          },
          cookie
        )
      })

      expect(response.statusCode).toBe(status)
    }
  )
})
