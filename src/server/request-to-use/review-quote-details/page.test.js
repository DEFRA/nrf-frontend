import { getByRole, getByText, queryByRole } from '@testing-library/dom'
import { submitForm } from '../../../test-utils/submit-form.js'
import { mockRecalculateLevy } from '../../../test-utils/mock-recalculate-levy.js'
import { mockCapacityCheck } from '../../../test-utils/mock-capacity-check.js'
import { CAPACITY_OUTCOMES } from '@defra/nrf-library'
import { setupSignedInTestServer } from '../../../test-utils/setup-signed-in-test-server.js'
import {
  seedRequestToUseSessionWith,
  setupSeededRequestToUseServer
} from '../../../test-utils/setup-seeded-request-to-use-server.js'
import { committedAmendmentAnswers } from '../../../test-utils/fixtures/check-your-answers-sessions.js'
import { reviewQuoteSession } from '../../../test-utils/fixtures/session.js'
import { failIfBackendCalled } from '../../../test-utils/fail-if-backend-called.js'
import { getResponse } from '../../../test-utils/get-response.js'
import { loadPage } from '../../../test-utils/load-page.js'
import { mergeCookies } from '../../../test-utils/merge-cookies.js'
import { findSummaryListRowElement } from '../../../test-utils/find-summary-list-row.js'
import { withCompleteQuoteSession } from '../../../test-utils/with-complete-quote-session.js'
import { withValidRetrieveQuoteSession } from '../../../test-utils/with-valid-retrieve-quote-session.js'
import { withValidQuoteSession } from '../../../test-utils/with-valid-quote-session.js'
import {
  mockCommitmentCertificate,
  mockCompareBoundaries,
  mockReadQuote,
  mockRedeemToken
} from '../../../test-utils/mock-get-quote.js'
import { savedQuote } from '../../../test-utils/fixtures/saved-quote.js'
import { magicLinkToken } from '../../../test-utils/fixtures/magic-link-token.js'
import { defraIdAccountEmail } from '../../../test-utils/fixtures/mock-user.js'
import { singleOrgEmployeeClaims } from '../../../test-utils/fixtures/defra-id-org-claims.js'
import {
  boundaryGeojson,
  boundaryGeojsonWithExcludedArea,
  edpId
} from '../../../test-utils/fixtures/boundary-geojson.js'
import {
  changedHousingUnits,
  originalNrlReference
} from '../../../test-utils/fixtures/quote.js'
import { notEnoughCapacityPageHeading } from '../../../test-utils/fixtures/page-titles.js'

const magicLink = `/request-to-use/retrieve/${savedQuote.reference}/${magicLinkToken}`
const reviewQuoteDetailsPath = '/request-to-use/review-quote-details'
const changeUnitNumberPath = '/request-to-use/change/unit-number'
const acceptLevyPath = '/request-to-use/accept-levy'
const notEnoughCapacityPath = '/request-to-use/not-enough-capacity'

describe('Review and amend the quote details page', () => {
  const { getServer, signIn, mswServer } = setupSignedInTestServer()
  const getSeededServer = setupSeededRequestToUseServer()
  let capacityRequests
  let seededAnswers

  beforeAll(() => {
    seedRequestToUseSessionWith(getSeededServer(), () => seededAnswers)
  })

  beforeEach(() => {
    seededAnswers = null
    capacityRequests = mockCapacityCheck({ mswServer })
  })

  it('should redirect to the start page when there is no session', async () => {
    const response = await getResponse({
      server: getServer(),
      requestUrl: '/request-to-use/review-quote-details'
    })

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe('/manage/start-page')
  })

  it('should redirect to the start page when there is no request to use session', async () => {
    const response = await getResponse({
      server: getServer(),
      requestUrl: '/request-to-use/review-quote-details',
      cookie: await withCompleteQuoteSession(getServer())
    })

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe('/manage/start-page')
  })

  it('should redirect to the start page when there is no quote session', async () => {
    const cookie = await withValidRetrieveQuoteSession(getSeededServer())

    const response = await getResponse({
      server: getSeededServer(),
      requestUrl: '/request-to-use/review-quote-details',
      cookie
    })

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe('/manage/start-page')
  })

  it('should redirect to the start page when the quote session is initialised but empty', async () => {
    const cookie = await withValidQuoteSession(getSeededServer())

    const response = await getResponse({
      server: getSeededServer(),
      requestUrl: '/request-to-use/review-quote-details',
      cookie
    })

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe('/manage/start-page')
  })

  it('should show the saved quote details from the session without fetching the quote from the backend', async () => {
    failIfBackendCalled(mswServer, ['/quotes'])
    const cookie = await withCompleteQuoteSession(getSeededServer())

    const document = await loadPage({
      requestUrl: '/request-to-use/review-quote-details',
      server: getSeededServer(),
      cookie
    })

    expect(document.title).toBe(
      'Review and amend the quote details for NRL-123456 - Nature restoration levy - GOV.UK'
    )
    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      'Review and amend the quote details for NRL-123456'
    )

    const keys = [...document.querySelectorAll('.govuk-summary-list__key')].map(
      (key) => key.textContent.trim()
    )
    expect(keys).toEqual([
      'Planning permission type',
      'Housing',
      'Number of housing units',
      'Red line boundary',
      'Email address'
    ])

    const values = [
      ...document.querySelectorAll('.govuk-summary-list__value')
    ].map((value) => value.textContent.trim())
    expect(values).toEqual([
      'Full planning permission',
      'Yes',
      '42',
      'Added',
      'test@example.com'
    ])

    expect(
      document.querySelector('.govuk-warning-text__text')
    ).toHaveTextContent(
      'Updates may result in a recalculation of available capacity and the levy amount.'
    )
  })

  it('should show the email address of the signed-in account when the magic link is opened while already signed in', async () => {
    // The quote was created with another email address
    mockRedeemToken(mswServer)
    mockReadQuote(mswServer, savedQuote)
    const { cookie: signedInCookie } = await signIn({
      claims: { ...singleOrgEmployeeClaims, email: defraIdAccountEmail }
    })

    const { headers } = await getResponse({
      server: getServer(),
      requestUrl: magicLink,
      cookie: signedInCookie
    })
    const cookie = mergeCookies(signedInCookie, headers['set-cookie'])

    const document = await loadPage({
      requestUrl: '/request-to-use/review-quote-details',
      server: getServer(),
      cookie
    })
    const emailAddressRow = findSummaryListRowElement(document, 'Email address')
    expect(emailAddressRow).toHaveTextContent(defraIdAccountEmail)
    expect(queryByRole(emailAddressRow, 'link')).not.toBeInTheDocument()
  })

  it('should link each changeable answer to its change page', async () => {
    const cookie = await withCompleteQuoteSession(getSeededServer())

    const document = await loadPage({
      requestUrl: '/request-to-use/review-quote-details',
      server: getSeededServer(),
      cookie
    })

    expect(
      getByRole(document, 'link', { name: 'Changeplanning permission type' })
    ).toHaveAttribute('href', '/request-to-use/change/planning-type')

    expect(
      getByRole(document, 'link', { name: 'Changered line boundary' })
    ).toHaveAttribute('href', '/request-to-use/change/boundary-type')

    expect(
      getByRole(document, 'link', {
        name: 'Changewhether you are developing housing'
      })
    ).toHaveAttribute('href', '/request-to-use/change/confirm-housing')

    expect(
      getByRole(document, 'link', { name: 'Changenumber of housing units' })
    ).toHaveAttribute('href', '/request-to-use/change/unit-number')
    expect(
      queryByRole(document, 'link', { name: 'Changeemail address' })
    ).not.toBeInTheDocument()
    expect(
      getByRole(document, 'button', { name: 'Continue' })
    ).toBeInTheDocument()
    expect(
      document.querySelector('input[name="csrfToken"]')
    ).toBeInTheDocument()
  })

  it('should render a boundary filename containing HTML as escaped text', async () => {
    // The real magic link flow writes the session this page reads,
    // so it is used here to seed a hostile uploaded filename.
    const hostileFilename = 'x<script>alert(1)</script>.geojson'
    mockRedeemToken(mswServer)
    mockReadQuote(mswServer, {
      ...savedQuote,
      boundary: { ...savedQuote.boundary, filename: hostileFilename }
    })

    const { headers } = await getResponse({
      server: getServer(),
      requestUrl: magicLink
    })
    const cookie = mergeCookies(null, headers['set-cookie'])

    const document = await loadPage({
      requestUrl: '/request-to-use/review-quote-details',
      server: getServer(),
      cookie
    })

    const boundaryValue = [
      ...document.querySelectorAll('.govuk-summary-list__value')
    ].find((value) => value.textContent.includes(hostileFilename))
    expect(boundaryValue).toBeDefined()
    expect(boundaryValue).toHaveTextContent(hostileFilename)
    expect(boundaryValue.querySelector('script')).toBeNull()
  })

  it('should show the quote details when the saved boundary has no WGS84 geometry', async () => {
    // The backend returns a null geometry when it can't convert a stored
    // boundary to WGS84.
    mockRedeemToken(mswServer)
    mockReadQuote(mswServer, {
      ...savedQuote,
      boundary: { ...savedQuote.boundary, geoJsonWgs84: null }
    })

    const { headers } = await getResponse({
      server: getServer(),
      requestUrl: magicLink
    })
    const cookie = mergeCookies(null, headers['set-cookie'])

    const document = await loadPage({
      requestUrl: reviewQuoteDetailsPath,
      server: getServer(),
      cookie
    })

    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      `Review and amend the quote details for ${savedQuote.reference}`
    )
  })

  it('should keep showing the uploaded filename after an abandoned switch to drawing', async () => {
    // The change boundary type page persists the chosen entry type straight
    // away; until a new boundary is drawn the uploaded file is still the
    // saved boundary, so the review page must keep showing its filename.
    mockRedeemToken(mswServer)
    mockReadQuote(mswServer, savedQuote)

    const { headers } = await getResponse({
      server: getServer(),
      requestUrl: magicLink
    })
    let cookie = mergeCookies(null, headers['set-cookie'])

    ;({ cookie } = await submitForm({
      requestUrl: '/request-to-use/change/boundary-type',
      server: getServer(),
      formData: { boundaryEntryType: 'draw' },
      cookie
    }))

    const document = await loadPage({
      requestUrl: '/request-to-use/review-quote-details',
      server: getServer(),
      cookie
    })

    const boundaryKey = getByText(document, 'Red line boundary')
    expect(boundaryKey.nextElementSibling).toHaveTextContent(
      'site-plan.geojson'
    )
  })

  it('should recalculate the levy and redirect to the accept levy page on continue', async () => {
    const requests = mockRecalculateLevy(mswServer)
    const cookie = await withCompleteQuoteSession(getSeededServer())

    const { response } = await submitForm({
      requestUrl: '/request-to-use/review-quote-details',
      server: getSeededServer(),
      formData: {},
      cookie
    })

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(acceptLevyPath)
    expect(requests.map(({ body }) => body)).toEqual([
      {
        edpId,
        units: reviewQuoteSession.quote.housingUnits,
        requestDate: expect.stringMatching(
          /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
        )
      }
    ])
  })

  it('should recalculate the levy for a changed number of units on continue', async () => {
    const requests = mockRecalculateLevy(mswServer)
    const { cookie } = await submitForm({
      requestUrl: changeUnitNumberPath,
      server: getSeededServer(),
      formData: { housingUnits: changedHousingUnits },
      cookie: await withCompleteQuoteSession(getSeededServer())
    })

    await submitForm({
      requestUrl: reviewQuoteDetailsPath,
      server: getSeededServer(),
      formData: {},
      cookie
    })

    expect(requests.map(({ body }) => body.units)).toEqual([
      changedHousingUnits
    ])
    expect(capacityRequests).toEqual([
      { housingUnits: changedHousingUnits, edpId }
    ])
  })

  it('should not check capacity when the page is shown or an answer is changed, only on continue', async () => {
    const cookie = await withCompleteQuoteSession(getSeededServer())

    await loadPage({
      requestUrl: '/request-to-use/review-quote-details',
      server: getSeededServer(),
      cookie
    })
    await submitForm({
      requestUrl: changeUnitNumberPath,
      server: getSeededServer(),
      formData: { housingUnits: changedHousingUnits },
      cookie
    })
    await loadPage({
      requestUrl: '/request-to-use/review-quote-details',
      server: getSeededServer(),
      cookie
    })

    expect(capacityRequests).toEqual([])
  })

  it('should show the not enough capacity remaining page on continue when not enough capacity remains', async () => {
    mockCapacityCheck({
      mswServer,
      outcome: CAPACITY_OUTCOMES.notEnoughCapacity
    })
    const levyRequests = mockRecalculateLevy(mswServer)
    const cookie = await withCompleteQuoteSession(getSeededServer())

    const { response } = await submitForm({
      requestUrl: '/request-to-use/review-quote-details',
      server: getSeededServer(),
      formData: {},
      cookie
    })
    const document = await loadPage({
      requestUrl: response.headers.location,
      server: getSeededServer(),
      cookie
    })

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(notEnoughCapacityPath)
    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      notEnoughCapacityPageHeading
    )
    expect(levyRequests).toEqual([])
  })

  it('should send the original NRL reference in the capacity check for a known amendment', async () => {
    mockRecalculateLevy(mswServer)
    seededAnswers = committedAmendmentAnswers
    const cookie = await withCompleteQuoteSession(getSeededServer())

    const { response } = await submitForm({
      requestUrl: '/request-to-use/review-quote-details',
      server: getSeededServer(),
      formData: {},
      cookie
    })

    expect(response.headers.location).toBe(acceptLevyPath)
    expect(capacityRequests).toEqual([
      {
        housingUnits: reviewQuoteSession.quote.housingUnits,
        originalNrlReference,
        edpId
      }
    ])
  })

  it('should check every unit when the original NRL reference did not match the boundary', async () => {
    mockRecalculateLevy(mswServer)
    mockCompareBoundaries(mswServer, { boundariesMatch: false })
    seededAnswers = { variation: 'yes', originalCommitted: 'yes' }
    const { cookie } = await submitForm({
      requestUrl: '/request-to-use/change/original-reference',
      server: getSeededServer(),
      formData: { originalReference: originalNrlReference },
      cookie: await withCompleteQuoteSession(getSeededServer())
    })

    await submitForm({
      requestUrl: '/request-to-use/review-quote-details',
      server: getSeededServer(),
      formData: {},
      cookie
    })

    expect(capacityRequests).toEqual([
      { housingUnits: reviewQuoteSession.quote.housingUnits, edpId }
    ])
  })

  it('should not record a commitment certificate when the user continues and then leaves without accepting the levy', async () => {
    mockRecalculateLevy(mswServer)
    const commitmentCertificateRequests = mockCommitmentCertificate(mswServer)
    const { cookie } = await submitForm({
      requestUrl: reviewQuoteDetailsPath,
      server: getSeededServer(),
      formData: {},
      cookie: await withCompleteQuoteSession(getSeededServer())
    })

    await loadPage({
      requestUrl: acceptLevyPath,
      server: getSeededServer(),
      cookie
    })
    await loadPage({
      requestUrl: reviewQuoteDetailsPath,
      server: getSeededServer(),
      cookie
    })

    expect(commitmentCertificateRequests).toEqual([])
  })

  it.each([
    [
      'the excluded area dropout when the saved boundary is in an exclusion zone',
      boundaryGeojsonWithExcludedArea,
      '/request-to-use/change/excluded-area?fromSummary=true'
    ],
    [
      'the not in EDP dropout when the saved boundary misses every EDP',
      boundaryGeojson,
      '/request-to-use/change/not-in-edp?fromSummary=true'
    ]
  ])(
    'should redirect to %s instead of recalculating the levy',
    async (_, boundaryGeojsonFixture, location) => {
      const requests = mockRecalculateLevy(mswServer)
      const cookie = await withCompleteQuoteSession(
        getSeededServer(),
        boundaryGeojsonFixture
      )

      const { response } = await submitForm({
        requestUrl: '/request-to-use/review-quote-details',
        server: getSeededServer(),
        formData: {},
        cookie
      })

      expect(response.statusCode).toBe(303)
      expect(response.headers.location).toBe(location)
      expect(requests).toEqual([])
    }
  )

  it.each([404, 422, 500])(
    'should show the 500 error page when the levy recalculation fails with %i',
    async (status) => {
      mockRecalculateLevy(mswServer, { status })
      const cookie = await withCompleteQuoteSession(getSeededServer())

      const { response, document } = await submitForm({
        requestUrl: '/request-to-use/review-quote-details',
        server: getSeededServer(),
        formData: {},
        cookie
      })

      expect(response.statusCode).toBe(500)
      expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
        'Sorry, there is a problem with the service'
      )
    }
  )

  it('should not render a back link or a delete link', async () => {
    const cookie = await withCompleteQuoteSession(getSeededServer())

    const document = await loadPage({
      requestUrl: '/request-to-use/review-quote-details',
      server: getSeededServer(),
      cookie
    })

    expect(
      queryByRole(document, 'link', { name: 'Back' })
    ).not.toBeInTheDocument()
    expect(
      queryByRole(document, 'link', { name: /Delete/ })
    ).not.toBeInTheDocument()
  })
})
