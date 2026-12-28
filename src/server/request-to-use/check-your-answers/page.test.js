import { getByRole, getByText, queryByRole } from '@testing-library/dom'
import { seedRequestToUseSessionWith } from '../../../test-utils/setup-seeded-request-to-use-server.js'
import { setupSignedInTestServer } from '../../../test-utils/setup-signed-in-test-server.js'
import { loadPage } from '../../../test-utils/load-page.js'
import { submitForm } from '../../../test-utils/submit-form.js'
import { saveDrawnBoundary } from '../../../test-utils/save-drawn-boundary.js'
import { getResponse } from '../../../test-utils/get-response.js'
import { getYarCookie } from '../../../test-utils/yar-cookie.js'
import { withCompleteQuoteSession } from '../../../test-utils/with-complete-quote-session.js'
import {
  mockCommitmentCertificate,
  mockCompareBoundaries
} from '../../../test-utils/mock-get-quote.js'
import { findSummaryListRowElement } from '../../../test-utils/find-summary-list-row.js'
import { expectFieldsetError } from '../../../test-utils/assertions.js'
import {
  agentClaims,
  citizenClaims,
  firstOrgId,
  firstOrgName,
  singleOrgEmployeeClaims
} from '../../../test-utils/fixtures/defra-id-org-claims.js'
import {
  accountFullName,
  agentOrganisationName,
  developerFullName,
  reviewDetailsAddress
} from '../../../test-utils/fixtures/review-details-personas.js'
import {
  checkYourAnswersSessions,
  committedAmendmentAnswers,
  incompleteCheckYourAnswersSessions
} from '../../../test-utils/fixtures/check-your-answers-sessions.js'
import { incompleteCheckYourAnswersScenarios } from '../../../test-utils/fixtures/incomplete-check-your-answers-scenarios.js'
import { defraIdAccountEmail } from '../../../test-utils/fixtures/mock-user.js'
import { notEnoughCapacityOutcome } from '../../../test-utils/fixtures/capacity-outcome.js'
import { recalculatedLevy } from '../../../test-utils/fixtures/levy.js'
import {
  notEnoughCapacityPageHeading,
  requestToUseCheckYourAnswersTitle
} from '../../../test-utils/fixtures/page-titles.js'
import { mockUser } from '../../../test-utils/fixtures/mock-user.js'
import { reviewQuoteSession } from '../../../test-utils/fixtures/session.js'
import { redrawnBoundaryGeojsonWithEdp } from '../../../test-utils/fixtures/boundary-geojson.js'
import {
  changedHousingUnits,
  fullQuote,
  originalNrlReference
} from '../../../test-utils/fixtures/quote.js'

const pagePath = '/request-to-use/check-your-answers'
// A change page's back link: the flag tells the page the user is backing out
// of an edit made from it, not loading it directly
const pageBackLinkPath = '/request-to-use/check-your-answers?change=true'
const pageHeading = 'Check your answers'
const readThisPath = '/request-to-use/read-this'
const startPath = '/manage/start-page'
const reviewQuoteDetailsPath = '/request-to-use/review-quote-details'
const incompleteAnswersHeading = 'Your details are incomplete'
const acceptLevyPath = '/request-to-use/accept-levy'
const notEnoughCapacityFromHerePath =
  '/request-to-use/not-enough-capacity?change=true'

// The summary rows come from the persona snapshot and the signed-in user's
// own name, so the page tests sign in as each persona. The backend mocks are
// registered on the same msw server as the Defra ID handlers.
const { getServer: getAppServer, signIn, mswServer } = setupSignedInTestServer()

let seededSession = null
beforeAll(() => {
  seedRequestToUseSessionWith(getAppServer(), () => seededSession)
})

afterEach(() => {
  seededSession = null
})

// Summary list row keys (SonarQube S1192)
const rowKeys = {
  acceptLevyAmount: 'Accept levy amount',
  requestingToUseAs: 'Requesting to use the levy as',
  fullName: 'Full name',
  developerBusinessName: 'Developer business name',
  address: 'Address',
  planningPermissionType: 'Planning permission type',
  housing: 'Housing',
  housingUnits: 'Number of housing units',
  redLineBoundary: 'Red line boundary',
  emailAddress: 'Email address'
}

// Seeds the request to use answers, then signs in as the persona over a
// completed quote session, so the page's guard sees both the saved quote and
// the answers.
const signInWithAnswers = async ({ claims, session }) => {
  seededSession = session
  const quoteCookie = await withCompleteQuoteSession(getAppServer())
  const { cookie } = await signIn({ claims, cookie: quoteCookie })
  return cookie
}

const loadSignedInPage = async ({ claims, session }) => {
  const cookie = await signInWithAnswers({ claims, session })
  return loadPage({ requestUrl: pagePath, server: getAppServer(), cookie })
}

describe('Check your answers page', () => {
  it('should redirect to the start page when there is no session', async () => {
    const { cookie } = await signIn({ claims: citizenClaims })

    const response = await getResponse({
      server: getAppServer(),
      requestUrl: pagePath,
      cookie
    })

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe(startPath)
  })

  // Sign-in comes first, whether or not a session from the retrieve quote
  // email link has been started
  it.each([
    ['no session', undefined],
    [
      'a session from the retrieve quote email link',
      reviewQuoteSession.requestToUse
    ]
  ])(
    'should redirect a signed-out visitor to sign in with %s',
    async (_, session) => {
      seededSession = session

      const response = await getResponse({
        server: getAppServer(),
        requestUrl: pagePath,
        cookie: session
          ? await withCompleteQuoteSession(getAppServer())
          : undefined
      })

      expect(response.statusCode).toBe(302)
      expect(response.headers.location).toBe('/auth/sign-in')
    }
  )

  it('should return a signed-out visitor to the page without the change flag after signing in', async () => {
    seededSession = checkYourAnswersSessions.individual
    // Only the page's path is remembered across sign-in, so a back link's
    // change flag is dropped
    const challenge = await getResponse({
      server: getAppServer(),
      requestUrl: pageBackLinkPath,
      cookie: await withCompleteQuoteSession(getAppServer())
    })

    expect(challenge.headers.location).toBe('/auth/sign-in')

    const { response: returned, cookie } = await signIn({
      claims: citizenClaims,
      cookie: getYarCookie(challenge)
    })

    expect(returned.headers.location).toBe(pagePath)

    const document = await loadPage({
      requestUrl: pagePath,
      server: getAppServer(),
      cookie
    })
    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      pageHeading
    )
  })

  it('should redirect a signed-out submit to sign in', async () => {
    const { response } = await submitForm({
      requestUrl: pagePath,
      server: getAppServer(),
      formData: { confirmInformation: 'Yes' }
    })

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe('/auth/sign-in')
  })

  it('should render the heading, title and submit button', async () => {
    const document = await loadSignedInPage({
      claims: singleOrgEmployeeClaims,
      session: checkYourAnswersSessions.employee
    })

    expect(document.title).toBe(requestToUseCheckYourAnswersTitle)
    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      'Check your answers'
    )
    expect(
      getByRole(document, 'button', { name: 'Confirm and submit' })
    ).toBeInTheDocument()
  })

  it('should link back to the read this page', async () => {
    const document = await loadSignedInPage({
      claims: citizenClaims,
      session: checkYourAnswersSessions.individual
    })

    expect(getByRole(document, 'link', { name: 'Back' })).toHaveAttribute(
      'href',
      '/request-to-use/read-this'
    )
  })

  it('should load with no redirect when continued to from the details to read page', async () => {
    const cookie = await signInWithAnswers({
      claims: citizenClaims,
      session: checkYourAnswersSessions.individual
    })
    const detailsToRead = await loadPage({
      requestUrl: readThisPath,
      server: getAppServer(),
      cookie
    })
    const continueHref = getByRole(detailsToRead, 'button', {
      name: 'Continue'
    }).getAttribute('href')

    const response = await getResponse({
      server: getAppServer(),
      requestUrl: continueHref,
      cookie
    })

    expect(response.statusCode).toBe(200)
    const document = await loadPage({
      requestUrl: continueHref,
      server: getAppServer(),
      cookie
    })
    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      pageHeading
    )
  })

  it('should label the confirmation checkbox group with the section heading rather than repeat the page heading', async () => {
    const document = await loadSignedInPage({
      claims: citizenClaims,
      session: checkYourAnswersSessions.individual
    })

    expect(
      getByRole(document, 'heading', {
        level: 2,
        name: 'Requesting to use the nature restoration levy'
      })
    ).toBeInTheDocument()
    expect(
      getByRole(document, 'group', {
        name: 'Requesting to use the nature restoration levy'
      })
    ).toBeInTheDocument()
  })

  it('should contain a CSRF token in the form', async () => {
    const document = await loadSignedInPage({
      claims: citizenClaims,
      session: checkYourAnswersSessions.individual
    })

    expect(
      document.querySelector('form input[name="csrfToken"]')
    ).toBeInTheDocument()
  })

  it.each(incompleteCheckYourAnswersScenarios)(
    'should redirect to the review and amend page, showing the email address of the signed-in account, when $scenario',
    async ({ claims, session }) => {
      // The quote was created with another email address
      const cookie = await signInWithAnswers({
        claims: { ...claims, email: defraIdAccountEmail },
        session
      })

      const response = await getResponse({
        server: getAppServer(),
        requestUrl: pagePath,
        cookie
      })
      expect(response.statusCode).toBe(302)
      expect(response.headers.location).toBe(reviewQuoteDetailsPath)

      const document = await loadPage({
        requestUrl: reviewQuoteDetailsPath,
        server: getAppServer(),
        cookie
      })
      expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
        /^Review and amend the quote details/
      )
      expect(
        findSummaryListRowElement(document, rowKeys.emailAddress)
      ).toHaveTextContent(defraIdAccountEmail)
    }
  )

  it.each(incompleteCheckYourAnswersScenarios)(
    'should show the incomplete answers page when backing out of a change and $scenario',
    async ({ claims, session }) => {
      const cookie = await signInWithAnswers({ claims, session })

      const response = await getResponse({
        server: getAppServer(),
        requestUrl: pageBackLinkPath,
        cookie
      })
      expect(response.statusCode).toBe(400)

      const document = await loadPage({
        requestUrl: pageBackLinkPath,
        server: getAppServer(),
        cookie
      })
      expect(document.title).toBe(
        `${incompleteAnswersHeading} - Nature restoration levy - GOV.UK`
      )
      expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
        incompleteAnswersHeading
      )
      expect(getByRole(document, 'main')).toHaveTextContent(
        'Use the Manage the nature restoration levy service and complete all the details.'
      )
      expect(
        getByRole(document, 'link', {
          name: 'Manage the nature restoration levy'
        })
      ).toHaveAttribute('href', reviewQuoteDetailsPath)
      expect(queryByRole(document, 'link', { name: 'Back' })).toBeNull()
      expect(
        queryByRole(document, 'button', { name: 'Confirm and submit' })
      ).toBeNull()
    }
  )

  /**
   * @param {number} housingUnits
   * @returns {(cookie: string) => Promise<import('../../../test-utils/get-response-and-cookie.js').ResponseWithCookie>} a submit of the change unit number page
   */
  const submitUnits = (housingUnits) => (cookie) =>
    submitForm({
      requestUrl: '/request-to-use/change/unit-number',
      server: getAppServer(),
      formData: { housingUnits },
      cookie
    })

  // The levy was priced for the previous answers, so after a change the user
  // has to price it again on the review page rather than submit it
  it.each([
    {
      change: 'changing the housing units',
      submitChange: submitUnits(changedHousingUnits),
      statusCode: 302,
      location: reviewQuoteDetailsPath
    },
    {
      change: 'changing the drawn boundary',
      submitChange: (cookie) =>
        saveDrawnBoundary({
          server: getAppServer(),
          mswServer,
          drawBoundaryPath: '/request-to-use/change/draw-boundary',
          boundaryGeojson: redrawnBoundaryGeojsonWithEdp,
          cookie
        }),
      statusCode: 302,
      location: reviewQuoteDetailsPath
    },
    {
      change: 'submitting the same housing units',
      submitChange: submitUnits(fullQuote.housingUnits),
      statusCode: 200,
      location: undefined
    }
  ])(
    'should respond $statusCode after $change',
    async ({ submitChange, statusCode, location }) => {
      const signedInCookie = await signInWithAnswers({
        claims: singleOrgEmployeeClaims,
        session: checkYourAnswersSessions.employee
      })
      seededSession = null

      const { cookie } = await submitChange(signedInCookie)

      const response = await getResponse({
        server: getAppServer(),
        requestUrl: pagePath,
        cookie
      })
      expect(response.statusCode).toBe(statusCode)
      expect(response.headers.location).toBe(location)
    }
  )

  it.each([
    {
      scenario: 'an agent',
      claims: agentClaims,
      session: checkYourAnswersSessions.agent,
      userType: 'A client you act for as an agent or third party',
      fullName: developerFullName,
      businessName: agentOrganisationName,
      hasFullNameLink: true
    },
    {
      scenario: 'an employee',
      claims: singleOrgEmployeeClaims,
      session: checkYourAnswersSessions.employee,
      userType: 'The business or organisation you work for',
      fullName: accountFullName,
      businessName: firstOrgName,
      hasFullNameLink: false
    },
    {
      scenario: 'an individual',
      claims: citizenClaims,
      session: checkYourAnswersSessions.individual,
      userType: 'Yourself, as an individual',
      fullName: accountFullName,
      businessName: null,
      hasFullNameLink: false
    }
  ])(
    'should show the summary rows for $scenario',
    async ({
      claims,
      session,
      userType,
      fullName,
      businessName,
      hasFullNameLink
    }) => {
      const document = await loadSignedInPage({ claims, session })

      expect(
        findSummaryListRowElement(document, rowKeys.acceptLevyAmount)
      ).toHaveTextContent('Yes, accept this amount')

      const userTypeRow = findSummaryListRowElement(
        document,
        rowKeys.requestingToUseAs
      )
      expect(userTypeRow).toHaveTextContent(userType)
      expect(userTypeRow.querySelector('a')).toBeNull()

      expect(
        findSummaryListRowElement(document, rowKeys.fullName)
      ).toHaveTextContent(fullName)
      expect(
        Boolean(
          queryByRole(
            findSummaryListRowElement(document, rowKeys.fullName),
            'link'
          )
        )
      ).toBe(hasFullNameLink)

      if (businessName) {
        const businessNameRow = findSummaryListRowElement(
          document,
          rowKeys.developerBusinessName
        )
        expect(businessNameRow).toHaveTextContent(businessName)
        expect(businessNameRow.querySelector('a')).toBeNull()
      } else {
        expect(
          findSummaryListRowElement(document, rowKeys.developerBusinessName)
        ).toBeUndefined()
      }

      const addressRow = findSummaryListRowElement(document, rowKeys.address)
      expect(addressRow).toHaveTextContent(reviewDetailsAddress.addressLine1)
      expect(addressRow).toHaveTextContent(reviewDetailsAddress.postcode)
    }
  )

  it('should link to the pages that change each answer', async () => {
    const document = await loadSignedInPage({
      claims: agentClaims,
      session: checkYourAnswersSessions.agent
    })

    expect(
      getByRole(document, 'link', {
        name: /whether you accept the levy amount/
      })
    ).toHaveAttribute('href', '/request-to-use/change/accept-levy')
    expect(getByRole(document, 'link', { name: /full name/ })).toHaveAttribute(
      'href',
      '/request-to-use/change/enter-address'
    )
    expect(
      getByRole(document, 'link', { name: /^Change\s*address$/ })
    ).toHaveAttribute('href', '/request-to-use/change/enter-address')
  })

  it('should show the development details of the saved quote, with the email address of the signed-in account', async () => {
    // The quote was created with another email address
    const document = await loadSignedInPage({
      claims: { ...citizenClaims, email: defraIdAccountEmail },
      session: checkYourAnswersSessions.individual
    })

    expect(
      findSummaryListRowElement(document, rowKeys.planningPermissionType)
    ).toHaveTextContent('Full planning permission')
    expect(
      findSummaryListRowElement(document, rowKeys.housing)
    ).toHaveTextContent('Yes')
    expect(
      findSummaryListRowElement(document, rowKeys.housingUnits)
    ).toHaveTextContent('42')
    expect(
      findSummaryListRowElement(document, rowKeys.redLineBoundary)
    ).toHaveTextContent('Added')
    expect(
      findSummaryListRowElement(document, rowKeys.emailAddress)
    ).toHaveTextContent(defraIdAccountEmail)
  })

  it('should link to the review and amend page to update the development details', async () => {
    const document = await loadSignedInPage({
      claims: citizenClaims,
      session: checkYourAnswersSessions.individual
    })

    expect(
      getByRole(document, 'link', { name: 'review your quote' })
    ).toHaveAttribute('href', reviewQuoteDetailsPath)
  })

  it('should show the email address of the signed-in account, here and on the review and amend page it links to', async () => {
    // The quote was created with another email address
    const cookie = await signInWithAnswers({
      claims: { ...citizenClaims, email: defraIdAccountEmail },
      session: checkYourAnswersSessions.individual
    })

    const document = await loadPage({
      requestUrl: pagePath,
      server: getAppServer(),
      cookie
    })
    const emailAddressRow = findSummaryListRowElement(
      document,
      rowKeys.emailAddress
    )
    expect(emailAddressRow).toHaveTextContent(defraIdAccountEmail)
    expect(queryByRole(emailAddressRow, 'link')).not.toBeInTheDocument()

    const reviewQuoteHref = getByRole(document, 'link', {
      name: 'review your quote'
    }).getAttribute('href')
    const reviewQuote = await loadPage({
      requestUrl: reviewQuoteHref,
      server: getAppServer(),
      cookie
    })
    const reviewEmailAddressRow = findSummaryListRowElement(
      reviewQuote,
      rowKeys.emailAddress
    )
    expect(reviewEmailAddressRow).toHaveTextContent(defraIdAccountEmail)
    expect(queryByRole(reviewEmailAddressRow, 'link')).not.toBeInTheDocument()
  })

  it('should show the recalculation warning', async () => {
    const document = await loadSignedInPage({
      claims: citizenClaims,
      session: checkYourAnswersSessions.individual
    })

    expect(
      getByText(
        document,
        'Updates may result in a recalculation of available capacity and the levy amount.'
      )
    ).toBeInTheDocument()
  })

  it('should link to the delete quote page', async () => {
    const document = await loadSignedInPage({
      claims: citizenClaims,
      session: checkYourAnswersSessions.individual
    })

    expect(
      getByRole(document, 'link', { name: /^Delete\s*quote details$/ })
    ).toHaveAttribute('href', '/request-to-use/change/delete-quote-details')
  })

  it('should record the commitment certificate and redirect to the confirmation page on submit', async () => {
    const requests = mockCommitmentCertificate(mswServer)

    const { response } = await submitForm({
      requestUrl: pagePath,
      server: getAppServer(),
      formData: { confirmInformation: 'Yes' },
      cookie: await signInWithAnswers({
        claims: singleOrgEmployeeClaims,
        session: checkYourAnswersSessions.employee
      })
    })

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe('/request-to-use/confirmation')
    expect(requests).toEqual([
      {
        createCommitmentCertificate: true,
        levy: recalculatedLevy,
        user: {
          defraId: mockUser.sub,
          email: mockUser.email,
          firstName: mockUser.firstName,
          lastName: mockUser.lastName
        },
        organisation: {
          defraId: firstOrgId,
          name: firstOrgName,
          relationshipType: 'employee'
        },
        developerFullName: accountFullName,
        address: reviewDetailsAddress,
        amendment: { isAmendment: false },
        quote: { planningType: 'full-planning-permission' }
      }
    ])
  })

  it.each([
    { scenario: 'there is no session', claims: citizenClaims, session: null },
    ...incompleteCheckYourAnswersScenarios
  ])(
    'should show the incomplete answers page without calling the backend on submit when $scenario',
    async ({ claims, session }) => {
      const requests = mockCommitmentCertificate(mswServer)

      const { response, document } = await submitForm({
        requestUrl: pagePath,
        server: getAppServer(),
        formData: { confirmInformation: 'Yes' },
        cookie: await signInWithAnswers({ claims, session })
      })

      expect(response.statusCode).toBe(400)
      expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
        incompleteAnswersHeading
      )
      expect(requests).toEqual([])
    }
  )

  it('should redirect back with a validation error when the confirmation box is not ticked', async () => {
    const cookie = await signInWithAnswers({
      claims: singleOrgEmployeeClaims,
      session: checkYourAnswersSessions.employee
    })

    const { response } = await submitForm({
      requestUrl: pagePath,
      server: getAppServer(),
      formData: {},
      cookie
    })

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(`${pagePath}#`)

    const document = await loadPage({
      requestUrl: pagePath,
      server: getAppServer(),
      cookie
    })

    expect(document.title).toBe(`Error: ${requestToUseCheckYourAnswersTitle}`)
    expectFieldsetError({
      document,
      errorMessage:
        'Tick the box to confirm the information is true, accurate and complete'
    })
  })

  it('should not show the validation error on the next form page when the answers are incomplete', async () => {
    const cookie = await signInWithAnswers({
      claims: singleOrgEmployeeClaims,
      session: checkYourAnswersSessions.employee
    })

    // The seed is saved after a response, so this request is what makes the
    // answers incomplete behind the form the user has open
    seededSession = incompleteCheckYourAnswersSessions.addressForAnotherAccount
    const openForm = await loadPage({
      requestUrl: pagePath,
      server: getAppServer(),
      cookie
    })
    expect(openForm.title).toBe(requestToUseCheckYourAnswersTitle)

    const { response, cookie: submittedCookie } = await submitForm({
      requestUrl: pagePath,
      server: getAppServer(),
      formData: {},
      cookie
    })

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(`${pagePath}#`)

    // The redirect replaces the form that would have shown the error
    const redirect = await getResponse({
      server: getAppServer(),
      requestUrl: pagePath,
      cookie: submittedCookie
    })
    expect(redirect.statusCode).toBe(302)
    expect(redirect.headers.location).toBe(reviewQuoteDetailsPath)

    const nextPage = await loadPage({
      requestUrl: acceptLevyPath,
      server: getAppServer(),
      cookie: submittedCookie
    })
    expect(nextPage.title).toBe(
      'Do you accept this nature restoration levy amount? - Nature restoration levy - GOV.UK'
    )
    expect(queryByRole(nextPage, 'alert')).toBeNull()
  })

  const submitPage = (cookie) =>
    submitForm({
      requestUrl: pagePath,
      server: getAppServer(),
      formData: { confirmInformation: 'Yes' },
      cookie
    })

  /**
   * Signs in with an amendment's answers, saved once so the test can change
   * them.
   * @param {import('../../common/types/session.js').RequestToUseSessionData} amendmentAnswers
   * @returns {Promise<string>} the cookie
   */
  const signInWithAmendment = async (amendmentAnswers) => {
    const cookie = await signInWithAnswers({
      claims: singleOrgEmployeeClaims,
      session: { ...checkYourAnswersSessions.employee, ...amendmentAnswers }
    })
    seededSession = null
    return cookie
  }

  // The 422 body is what the backend's commitment certificate endpoint sends
  it('should show the not enough capacity page, with a Back link to this page, when the backend refuses the units', async () => {
    mockCommitmentCertificate(mswServer, {
      status: 422,
      body: { outcome: notEnoughCapacityOutcome }
    })
    const cookie = await signInWithAnswers({
      claims: singleOrgEmployeeClaims,
      session: checkYourAnswersSessions.employee
    })

    const { response } = await submitPage(cookie)

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(notEnoughCapacityFromHerePath)
    const refusedPage = await loadPage({
      requestUrl: response.headers.location,
      server: getAppServer(),
      cookie
    })
    expect(getByRole(refusedPage, 'heading', { level: 1 })).toHaveTextContent(
      notEnoughCapacityPageHeading
    )
    expect(getByRole(refusedPage, 'link', { name: 'Back' })).toHaveAttribute(
      'href',
      pageBackLinkPath
    )
  })

  it.each([
    {
      change: 'the development is no longer an amendment',
      requestUrl: '/request-to-use/change/variation',
      formData: { variation: 'no' },
      amendment: { isAmendment: false }
    },
    {
      change: 'the original permission did not rely on the levy',
      requestUrl: '/request-to-use/change/original-committed',
      formData: { originalCommitted: 'no' },
      amendment: { isAmendment: true, isOriginalNrl: false }
    }
  ])(
    'should submit the changed answer, without going back to the review page, when $change',
    async ({ requestUrl, formData, amendment }) => {
      const requests = mockCommitmentCertificate(mswServer)
      const signedInCookie = await signInWithAmendment(
        committedAmendmentAnswers
      )

      const { cookie } = await submitForm({
        requestUrl,
        server: getAppServer(),
        formData,
        cookie: signedInCookie
      })
      const { response } = await submitPage(cookie)

      expect(response.statusCode).toBe(303)
      expect(response.headers.location).toBe('/request-to-use/confirmation')
      expect(requests).toEqual([expect.objectContaining({ amendment })])
    }
  )

  it('should not submit straight after entering a reference whose certificate covers all the units', async () => {
    const requests = mockCommitmentCertificate(mswServer)
    mockCompareBoundaries(mswServer, { originalCoversUnits: true })
    const signedInCookie = await signInWithAmendment({
      variation: 'yes',
      originalCommitted: 'yes'
    })

    const { response: changeResponse, cookie } = await submitForm({
      requestUrl: '/request-to-use/change/original-reference',
      server: getAppServer(),
      formData: { originalReference: originalNrlReference },
      cookie: signedInCookie
    })
    expect(changeResponse.headers.location).toBe(
      '/request-to-use/use-original-commitment'
    )

    const { response, document } = await submitPage(cookie)

    expect(response.statusCode).toBe(400)
    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      incompleteAnswersHeading
    )
    expect(requests).toEqual([])
  })

  it.each([
    ['404', { status: 404 }],
    ['409', { status: 409 }],
    ['500', { status: 500 }],
    ['422 and no outcome', { status: 422 }],
    ['422 and an unknown outcome', { status: 422, body: { outcome: 'other' } }]
  ])(
    'should show the 500 error page when the backend responds with %s',
    async (_, backendResponse) => {
      mockCommitmentCertificate(mswServer, backendResponse)

      const { response, document } = await submitPage(
        await signInWithAnswers({
          claims: singleOrgEmployeeClaims,
          session: checkYourAnswersSessions.employee
        })
      )

      expect(response.statusCode).toBe(500)
      expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
        'Sorry, there is a problem with the service'
      )
    }
  )
})
