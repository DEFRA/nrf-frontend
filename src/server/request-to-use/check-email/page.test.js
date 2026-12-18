import { getByRole, getByText, queryByRole } from '@testing-library/dom'
import { setupSignedInTestServer } from '../../../test-utils/setup-signed-in-test-server.js'
import { seedRequestToUseSessionWith } from '../../../test-utils/setup-seeded-request-to-use-server.js'
import { getResponseAndCookie } from '../../../test-utils/get-response-and-cookie.js'
import { followGetRedirect } from '../../../test-utils/follow-get-redirect.js'
import { getYarCookie } from '../../../test-utils/yar-cookie.js'
import { loadPage } from '../../../test-utils/load-page.js'
import { signOutThroughDefraId } from '../../../test-utils/sign-out-through-defra-id.js'
import { getSignOutFormData } from '../../../test-utils/get-sign-out-form-data.js'
import { defraIdEndSessionEndpoint } from '../../../test-utils/defra-id-sign-in-handlers.js'
import { signedOutCallbackUrl } from '../../../test-utils/fixtures/sign-out.js'
import { submitForm } from '../../../test-utils/submit-form.js'
import { withCompleteQuoteSession } from '../../../test-utils/with-complete-quote-session.js'
import { findSummaryListRowElement } from '../../../test-utils/find-summary-list-row.js'
import { expectFieldsetError } from '../../../test-utils/assertions.js'
import {
  mockReadQuote,
  mockRedeemToken
} from '../../../test-utils/mock-get-quote.js'
import { mockRecalculateLevy } from '../../../test-utils/mock-recalculate-levy.js'
import {
  defraIdAccountEmail,
  mockUser,
  mockUserWithoutEmail
} from '../../../test-utils/fixtures/mock-user.js'
import {
  otherEmailEmployeeClaims,
  otherEmailOtherOrgEmployeeClaims
} from '../../../test-utils/fixtures/defra-id-org-claims.js'
import { acceptedRequest } from '../../../test-utils/fixtures/check-your-answers-sessions.js'
import { reviewDetailsAddress } from '../../../test-utils/fixtures/review-details-personas.js'
import { savedQuote } from '../../../test-utils/fixtures/saved-quote.js'
import { magicLinkToken } from '../../../test-utils/fixtures/magic-link-token.js'

const pagePath = '/request-to-use/check-email'
const heading = 'You have updated your email address'
const hintText =
  'You are using a different email address from the one you used when you got your quote.'
const errorMessage = 'Select if you want to continue with this email address'
const continueLabel = `Continue with ${defraIdAccountEmail}`
const signInAgainLabel = 'Sign in again with a different email address'
const continueAnswer = 'continue'
const enterAddressPath = '/request-to-use/enter-address'
const enterAddressHeading = 'What is the address for CDP Child Org 1?'
const reviewQuoteDetailsPath = '/request-to-use/review-quote-details'
const acceptLevyPath = '/request-to-use/accept-levy'
const variationPath = '/request-to-use/variation'
const defraAccountUserTypePath = '/request-to-use/defra-account-user-type'
const signInPath = '/auth/sign-in'
const startPath = '/manage/start-page'
const magicLink = `/request-to-use/retrieve/${savedQuote.reference}/${magicLinkToken}`

// The quote fixtures were created with the mock user's email address, so only
// an account signed in with another one is asked about it
const { getServer, signIn, mswServer } = setupSignedInTestServer()

let seededSession = null
beforeAll(() => {
  seedRequestToUseSessionWith(getServer(), () => seededSession)
})

afterEach(() => {
  seededSession = null
})

// Signs in over a complete quote session, with the answers the journey has
// saved by the time the enter address page is reached
const signInWithQuoteSession = async (claims = otherEmailEmployeeClaims) => {
  seededSession = acceptedRequest
  const { cookie } = await signIn({
    claims,
    cookie: await withCompleteQuoteSession(getServer())
  })
  return cookie
}

const get = (requestUrl, cookie) =>
  getResponseAndCookie({ server: getServer(), requestUrl, cookie })

// Answers the review and amendment questions an already signed-in user meets
// after the magic link, up to the first page that needs their signed-in details
const reachEnterAddressStep = async (cookie) => {
  mockRedeemToken(mswServer)
  mockReadQuote(mswServer, savedQuote)
  mockRecalculateLevy(mswServer)

  let current = await followGetRedirect({
    server: getServer(),
    url: magicLink,
    cookie
  })
  for (const [requestUrl, formData] of [
    [reviewQuoteDetailsPath, {}],
    [acceptLevyPath, { acceptLevy: 'yes' }],
    [variationPath, { variation: 'no' }]
  ]) {
    ;({ cookie: current } = await submitForm({
      requestUrl,
      server: getServer(),
      formData,
      cookie: current
    }))
  }
  return current
}

// Chooses to sign in again, posting the sign-out fields the page's form holds,
// and follows the redirects through Defra ID's sign-out, which ends back at
// the page the user was on, still signed out
const askToSignInAgain = async (cookie) => {
  const document = await loadPage({
    requestUrl: pagePath,
    server: getServer(),
    cookie
  })
  const signOutFields = getSignOutFormData(
    getByRole(document, 'button', { name: 'Continue' }).closest('form')
  )
  expect(signOutFields).toEqual({
    id_token_hint: expect.any(String),
    post_logout_redirect_uri: signedOutCallbackUrl,
    state: expect.any(String)
  })

  const signedOut = await signOutThroughDefraId({
    server: getServer(),
    cookie,
    signOutUrl: pagePath,
    formData: { checkEmail: 'different-email', ...signOutFields }
  })
  expect(signedOut.signingOut.statusCode).toBe(307)
  expect(signedOut.signingOut.headers.location).toBe(defraIdEndSessionEndpoint)
  expect(signedOut.response.statusCode).toBe(302)
  expect(signedOut.response.headers.location).toBe(enterAddressPath)

  return signedOut.cookie
}

describe('You have updated your email address page', () => {
  it('should redirect a signed-out visitor to sign in', async () => {
    const { response } = await get(pagePath)

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe(signInPath)
  })

  it('should send a signed-out visitor who submits to sign in, and bring them back to the page', async () => {
    const challenge = await submitForm({
      requestUrl: pagePath,
      server: getServer(),
      formData: { checkEmail: continueAnswer }
    })

    expect(challenge.response.statusCode).toBe(303)
    expect(challenge.response.headers.location).toBe(signInPath)

    const { response } = await signIn({
      claims: otherEmailEmployeeClaims,
      cookie: getYarCookie(challenge.response)
    })

    expect(response.headers.location).toBe(pagePath)
  })

  it('should redirect to the start page when there is no request to use session', async () => {
    const { cookie } = await signIn({
      claims: otherEmailEmployeeClaims,
      cookie: await withCompleteQuoteSession(getServer())
    })

    const { response } = await get(pagePath, cookie)

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe(startPath)
  })

  it('should show the heading, the hint and both options with none selected', async () => {
    const document = await loadPage({
      requestUrl: pagePath,
      server: getServer(),
      cookie: await signInWithQuoteSession()
    })

    expect(document.title).toMatch(/^You have updated your email address - /)
    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      heading
    )
    expect(getByText(document, hintText)).toBeInTheDocument()
    expect(
      getByRole(document, 'group', { name: heading })
    ).toHaveAccessibleDescription(hintText)
    expect(
      getByRole(document, 'radio', { name: continueLabel })
    ).not.toBeChecked()
    expect(
      getByRole(document, 'radio', { name: signInAgainLabel })
    ).not.toBeChecked()
    expect(
      getByRole(document, 'button', { name: 'Continue' })
    ).toBeInTheDocument()
  })

  it('should let a long email address wrap inside its option label', async () => {
    const document = await loadPage({
      requestUrl: pagePath,
      server: getServer(),
      cookie: await signInWithQuoteSession()
    })

    expect(getByText(document, continueLabel)).toHaveClass(
      'govuk-!-text-break-word'
    )
  })

  it('should have no back link and no sign out button', async () => {
    const document = await loadPage({
      requestUrl: pagePath,
      server: getServer(),
      cookie: await signInWithQuoteSession()
    })

    expect(
      queryByRole(document, 'link', { name: 'Back' })
    ).not.toBeInTheDocument()
    expect(
      queryByRole(document, 'button', { name: 'Sign out' })
    ).not.toBeInTheDocument()
  })

  it('should contain a CSRF token in the form', async () => {
    const document = await loadPage({
      requestUrl: pagePath,
      server: getServer(),
      cookie: await signInWithQuoteSession()
    })

    expect(
      document.querySelector('form input[name="csrfToken"]')
    ).toBeInTheDocument()
  })

  it('should hold the enter address page until the user continues, then let it open', async () => {
    const cookie = await signInWithQuoteSession()

    const held = await get(enterAddressPath, cookie)
    expect(held.response.statusCode).toBe(302)
    expect(held.response.headers.location).toBe(pagePath)

    const { response, cookie: continued } = await submitForm({
      requestUrl: pagePath,
      server: getServer(),
      formData: { checkEmail: continueAnswer },
      cookie
    })
    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(enterAddressPath)

    const document = await loadPage({
      requestUrl: enterAddressPath,
      server: getServer(),
      cookie: continued
    })
    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      enterAddressHeading
    )
  })

  it('should send a post to the enter address page on to the check, keeping the address typed there', async () => {
    const { response, cookie } = await submitForm({
      requestUrl: enterAddressPath,
      server: getServer(),
      formData: { formVariant: 'employee', ...reviewDetailsAddress },
      cookie: await signInWithQuoteSession()
    })

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(pagePath)

    const { cookie: continued } = await submitForm({
      requestUrl: pagePath,
      server: getServer(),
      formData: { checkEmail: continueAnswer },
      cookie
    })
    const document = await loadPage({
      requestUrl: enterAddressPath,
      server: getServer(),
      cookie: continued
    })
    expect(
      getByRole(document, 'textbox', { name: 'Address line 1' })
    ).toHaveValue(reviewDetailsAddress.addressLine1)
  })

  it('should show none of the enter address page errors on the check', async () => {
    const failed = await submitForm({
      requestUrl: enterAddressPath,
      server: getServer(),
      formData: { formVariant: 'employee' },
      cookie: await signInWithQuoteSession()
    })

    // The form sends the failed post back to itself, and the check sends that on
    const form = await get(failed.response.headers.location, failed.cookie)
    expect(form.response.statusCode).toBe(302)
    expect(form.response.headers.location).toBe(pagePath)

    const document = await loadPage({
      requestUrl: pagePath,
      server: getServer(),
      cookie: form.cookie
    })
    expect(document.title).toMatch(/^You have updated your email address - /)
    expect(
      queryByRole(document, {
        link: {
          name: 'Enter address line 1, typically the building and street'
        }
      })
    ).not.toBeInTheDocument()
  })

  it('should show the saved answer selected when the page is revisited', async () => {
    const { cookie } = await submitForm({
      requestUrl: pagePath,
      server: getServer(),
      formData: { checkEmail: continueAnswer },
      cookie: await signInWithQuoteSession()
    })

    const document = await loadPage({
      requestUrl: pagePath,
      server: getServer(),
      cookie
    })

    expect(getByRole(document, 'radio', { name: continueLabel })).toBeChecked()
    expect(
      getByRole(document, 'radio', { name: signInAgainLabel })
    ).not.toBeChecked()
  })

  it.each([
    {
      scenario: 'asks again when the same account signs in',
      claims: otherEmailEmployeeClaims,
      asked: true
    },
    {
      scenario: 'asks again when the new email address still differs',
      claims: otherEmailOtherOrgEmployeeClaims,
      asked: true
    },
    {
      scenario: 'goes straight on when the new email address matches the quote',
      claims: mockUser,
      asked: false
    }
  ])('should sign in again, then $scenario', async ({ claims, asked }) => {
    const signedOut = await askToSignInAgain(await signInWithQuoteSession())

    const challenge = await get(enterAddressPath, signedOut)
    expect(challenge.response.statusCode).toBe(302)
    expect(challenge.response.headers.location).toBe(signInPath)

    const { response, cookie } = await signIn({
      claims,
      cookie: challenge.cookie
    })
    expect(response.headers.location).toBe(enterAddressPath)

    const enterAddress = await get(enterAddressPath, cookie)
    expect(enterAddress.response.statusCode).toBe(asked ? 302 : 200)

    if (asked) {
      expect(enterAddress.response.headers.location).toBe(pagePath)
      // Choosing to sign in again is not continuing with an email address
      const document = await loadPage({
        requestUrl: pagePath,
        server: getServer(),
        cookie
      })
      expect(
        getByRole(document, 'radio', { name: `Continue with ${claims.email}` })
      ).not.toBeChecked()
    }
  })

  it('should keep the quote answers when the user signs in again, so they carry on with their request', async () => {
    const signedOut = await askToSignInAgain(await signInWithQuoteSession())
    const { cookie } = await signIn({
      claims: mockUser,
      cookie: signedOut
    })

    const document = await loadPage({
      requestUrl: reviewQuoteDetailsPath,
      server: getServer(),
      cookie
    })

    expect(
      getByRole(document, 'heading', {
        level: 1,
        name: `Review and amend the quote details for ${savedQuote.reference}`
      })
    ).toBeInTheDocument()
  })

  it.each([
    { scenario: 'no option is selected', formData: {} },
    {
      scenario: 'the value is not a recognised option',
      formData: { checkEmail: 'maybe' }
    }
  ])(
    'should redirect back with a validation error when $scenario',
    async ({ formData }) => {
      const { response, cookie } = await submitForm({
        requestUrl: pagePath,
        server: getServer(),
        formData,
        cookie: await signInWithQuoteSession()
      })

      expect(response.statusCode).toBe(303)
      expect(response.headers.location).toBe(`${pagePath}#`)

      const document = await loadPage({
        requestUrl: pagePath,
        server: getServer(),
        cookie
      })
      expectFieldsetError({ document, errorMessage })
      expect(
        getByRole(document, 'link', { name: errorMessage })
      ).toHaveAttribute('href', '#checkEmail')
      expect(document.title).toMatch(
        /^Error: You have updated your email address - /
      )
    }
  )

  it.each([
    {
      scenario: 'the email address matches the quote email',
      claims: mockUser
    },
    {
      scenario: 'the account has no email address',
      claims: mockUserWithoutEmail
    }
  ])(
    'should go on to the enter address page when $scenario',
    async ({ claims }) => {
      const cookie = await signInWithQuoteSession(claims)

      const { response } = await get(pagePath, cookie)
      expect(response.statusCode).toBe(302)
      expect(response.headers.location).toBe(enterAddressPath)

      const submitted = await submitForm({
        requestUrl: pagePath,
        server: getServer(),
        formData: { checkEmail: continueAnswer },
        cookie
      })
      expect(submitted.response.statusCode).toBe(303)
      expect(submitted.response.headers.location).toBe(enterAddressPath)
    }
  )

  it.each([
    {
      scenario: 'asks about the email address before enter address',
      claims: otherEmailEmployeeClaims,
      asked: true
    },
    {
      scenario: 'goes straight to enter address when the email address matches',
      claims: mockUser,
      asked: false
    }
  ])(
    'should take an already signed-in user through the magic link and $scenario',
    async ({ claims, asked }) => {
      // Signed in before the magic link is opened
      const { cookie } = await signIn({ claims })
      const walked = await reachEnterAddressStep(cookie)

      // The pre-sign-in pages let a signed-in user through
      const userType = await get(defraAccountUserTypePath, walked)
      expect(userType.response.statusCode).toBe(302)
      expect(userType.response.headers.location).toBe(enterAddressPath)

      const enterAddress = await get(enterAddressPath, walked)
      expect(enterAddress.response.statusCode).toBe(asked ? 302 : 200)

      if (asked) {
        expect(enterAddress.response.headers.location).toBe(pagePath)
        const document = await loadPage({
          requestUrl: pagePath,
          server: getServer(),
          cookie: walked
        })
        expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
          heading
        )
        expect(
          getByRole(document, 'radio', { name: continueLabel })
        ).not.toBeChecked()
      }
    }
  )

  it('should show the signed-in email address on the review page once the user has continued', async () => {
    const { cookie } = await signIn({ claims: otherEmailEmployeeClaims })
    const walked = await reachEnterAddressStep(cookie)

    const { response, cookie: continued } = await submitForm({
      requestUrl: pagePath,
      server: getServer(),
      formData: { checkEmail: continueAnswer },
      cookie: walked
    })
    expect(response.statusCode).toBe(303)

    const document = await loadPage({
      requestUrl: reviewQuoteDetailsPath,
      server: getServer(),
      cookie: continued
    })
    expect(
      findSummaryListRowElement(document, 'Email address')
    ).toHaveTextContent(defraIdAccountEmail)
  })
})
