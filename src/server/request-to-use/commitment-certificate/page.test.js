import {
  getByRole,
  getByText,
  queryByRole,
  queryByText
} from '@testing-library/dom'
import { setupSignedInTestServer } from '../../../test-utils/setup-signed-in-test-server.js'
import { getYarCookie } from '../../../test-utils/yar-cookie.js'
import {
  defraIdAccountEmail,
  mockUser,
  otherDefraIdUserSub
} from '../../../test-utils/fixtures/mock-user.js'
import {
  allowListedStaffEmail,
  staffEmail
} from '../../../test-utils/fixtures/internal-staff-access.js'
import { enableMetrics } from '../../../test-utils/enable-metrics.js'
import { assertContactDetails } from '../../../test-utils/assert-contact-details.js'
import { assertInlineScriptsAllowed } from '../../../test-utils/assert-inline-scripts-allowed.js'
import {
  noAccessHeading,
  noAccessTitle
} from '../../../test-utils/fixtures/page-titles.js'
import { loadPage } from '../../../test-utils/load-page.js'
import { getResponse } from '../../../test-utils/get-response.js'
import {
  mockGetQuoteError,
  mockReadQuote
} from '../../../test-utils/mock-get-quote.js'
import { mockInternalStaffAccessCheck } from '../../../test-utils/mock-internal-staff-access-check.js'
import {
  boundaryGeojson,
  unitSquareMapBounds
} from '../../../test-utils/fixtures/boundary-geojson.js'
import {
  certificateEdp,
  certificateExpiryDateText,
  certificateInflationAdjustedAmountText,
  certificateIssueDateText,
  certificateProvisionalAmountText,
  certificateQuote,
  certificateQuoteWithoutCertificateObject,
  uncommittedQuote,
  housingUnitsInThousands,
  housingUnitsInThousandsText
} from '../../../test-utils/fixtures/quote.js'
import { mockPutMetric } from '../../../test-utils/mock-aws-embedded-metrics.js'

// The metrics library's AWS boundary; metrics are switched on in describe('access')
vi.mock(import('aws-embedded-metrics'), async (importOriginal) =>
  (
    await import('../../../test-utils/mock-aws-embedded-metrics.js')
  ).mockAwsEmbeddedMetrics(importOriginal)
)

const attemptMetric = 'commitmentCertificateAccessAttempt'
const deniedMetric = 'commitmentCertificateAccessDenied'
const allowListMetric = 'commitmentCertificateAccessAllowList'
const metricNames = () => mockPutMetric.mock.calls.map(([name]) => name)

const { reference } = certificateQuote
const pagePath = `/request-to-use/commitment-certificate/${reference}`
const mapId = 'certificate-boundary-map'
const mapHeading = 'Red line boundary'
const pageHeading = 'Nature restoration levy – commitment certificate'

const agent = certificateQuote
const { commitmentCertificate } = certificateQuote
const individual = {
  ...certificateQuote,
  organisation: null,
  commitmentCertificate: { ...commitmentCertificate, organisationName: null }
}
const quoteWithNoUser = { ...agent, user: null }

describe('Commitment certificate page', () => {
  const { getServer, signIn, mswServer } = setupSignedInTestServer()
  let cookie

  beforeEach(async () => {
    ;({ cookie } = await signIn())
  })

  const load = async (quote) => {
    mockReadQuote(mswServer, quote)
    return loadPage({ requestUrl: pagePath, server: getServer(), cookie })
  }

  const get = (requestUrl = pagePath) =>
    getResponse({ server: getServer(), requestUrl, cookie })

  describe('access', () => {
    enableMetrics()

    beforeEach(() => {
      mockInternalStaffAccessCheck(mswServer)
    })

    it('should count an attempt only when the owner views the certificate', async () => {
      await load(agent)

      expect(metricNames()).toEqual([attemptMetric])
    })

    it('should count an attempt and a denial when another user views it', async () => {
      const { cookie: otherCookie } = await signIn({
        claims: { sub: otherDefraIdUserSub }
      })
      mockReadQuote(mswServer, agent)

      await getResponse({
        server: getServer(),
        requestUrl: pagePath,
        cookie: otherCookie
      })

      expect(metricNames()).toEqual([attemptMetric, deniedMetric])
    })

    it('should count an attempt but no mismatch for a quote with no user', async () => {
      mockReadQuote(mswServer, quoteWithNoUser)

      await get()

      expect(metricNames()).toEqual([attemptMetric])
    })

    it('should count nothing for a signed-out visitor or an unknown reference', async () => {
      await getResponse({ server: getServer(), requestUrl: pagePath })
      mockGetQuoteError(mswServer, reference, 404)
      await get()

      expect(mockPutMetric).not.toHaveBeenCalled()
    })

    it('should send a signed-out visitor to sign in without reading the quote', async () => {
      const response = await getResponse({
        server: getServer(),
        requestUrl: pagePath
      })

      expect(response.statusCode).toBe(302)
      expect(response.headers.location).toBe('/auth/sign-in')
    })

    it('should return a signed-out visitor to the certificate after signing in', async () => {
      mockReadQuote(mswServer, agent)
      const challenge = await getResponse({
        server: getServer(),
        requestUrl: pagePath
      })

      const { response, cookie: signedInCookie } = await signIn({
        cookie: getYarCookie(challenge)
      })
      expect(response.headers.location).toBe(pagePath)

      const document = await loadPage({
        requestUrl: pagePath,
        server: getServer(),
        cookie: signedInCookie
      })
      expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
        pageHeading
      )
    })

    it('should show a signed-in user who is not the owner the 403 page with no certificate content', async () => {
      const { cookie: otherCookie } = await signIn({
        claims: { sub: otherDefraIdUserSub }
      })
      mockReadQuote(mswServer, agent)

      const response = await getResponse({
        server: getServer(),
        requestUrl: pagePath,
        cookie: otherCookie
      })

      expect(response.statusCode).toBe(403)
      expect(response.payload).not.toContain(agent.developerFullName)
      expect(response.payload).not.toContain(pageHeading)
    })

    describe('allow-list', () => {
      it.each([
        ['another user', agent],
        ['a quote with no committed user', quoteWithNoUser]
      ])(
        'should show a user on the allow-list the certificate for %s',
        async (_, quote) => {
          const { cookie: staffCookie } = await signIn({
            claims: {
              sub: otherDefraIdUserSub,
              email: staffEmail
            }
          })
          const requests = mockInternalStaffAccessCheck(mswServer, {
            allowedEmails: [allowListedStaffEmail]
          })
          mockReadQuote(mswServer, quote)

          const response = await getResponse({
            server: getServer(),
            requestUrl: pagePath,
            cookie: staffCookie
          })

          expect(response.statusCode).toBe(200)
          expect(response.payload).toContain(pageHeading)
          expect(requests).toEqual([
            {
              accessType: 'commitment_certificate',
              email: staffEmail
            }
          ])
          expect(metricNames()).toEqual([attemptMetric, allowListMetric])
        }
      )

      it.each([
        ['is not on the allow-list', 200, 403],
        ['has an email the allow-list check rejects as invalid', 400, 403],
        ['cannot be checked because the allow-list check fails', 500, 500]
      ])(
        'should not show the certificate to a user who %s',
        async (_, checkStatus, expectedStatus) => {
          const { cookie: otherCookie } = await signIn({
            claims: {
              sub: otherDefraIdUserSub
            }
          })
          mockInternalStaffAccessCheck(mswServer, { status: checkStatus })
          mockReadQuote(mswServer, agent)

          const response = await getResponse({
            server: getServer(),
            requestUrl: pagePath,
            cookie: otherCookie
          })

          expect(response.statusCode).toBe(expectedStatus)
          expect(response.payload).not.toContain(pageHeading)
        }
      )

      it('should not ask the backend for the owner', async () => {
        const requests = mockInternalStaffAccessCheck(mswServer)

        await load(agent)

        expect(requests).toEqual([])
      })
    })

    it('should show the you do not have access page with Natural England contact details', async () => {
      const { cookie: otherCookie } = await signIn({
        claims: { sub: otherDefraIdUserSub }
      })
      mockReadQuote(mswServer, agent)

      const document = await loadPage({
        requestUrl: pagePath,
        server: getServer(),
        cookie: otherCookie
      })

      expect(document.title).toBe(noAccessTitle)
      expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
        noAccessHeading
      )
      expect(queryByRole(document, 'link', { name: 'Back' })).toBeNull()
      assertContactDetails(document)
    })

    it('should let the inline scripts run on the you do not have access page', async () => {
      mockReadQuote(mswServer, quoteWithNoUser)

      const response = await get()

      expect(response.statusCode).toBe(403)
      assertInlineScriptsAllowed(response)
    })

    it('should deny a quote with no committed user', async () => {
      mockReadQuote(mswServer, quoteWithNoUser)

      expect((await get()).statusCode).toBe(403)
    })

    it('should show the owner the certificate when their email differs from the quote email', async () => {
      const { cookie: ownerCookie } = await signIn({
        claims: { sub: mockUser.sub, email: defraIdAccountEmail }
      })
      mockReadQuote(mswServer, agent)

      const document = await loadPage({
        requestUrl: pagePath,
        server: getServer(),
        cookie: ownerCookie
      })

      expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
        pageHeading
      )
    })
  })

  it('should show the heading and a title with the NRL reference', async () => {
    const document = await load(agent)

    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      pageHeading
    )
    expect(document.title).toMatch(
      new RegExp(`^${pageHeading} ${reference} - `)
    )
  })

  it('should not show the beta phase banner', async () => {
    const document = await load(agent)

    expect(queryByText(document, 'Beta')).not.toBeInTheDocument()
  })

  it('should include the Natural England logo for printing', async () => {
    const document = await load(agent)

    expect(
      getByRole(document, 'img', { name: 'Natural England' })
    ).toHaveAttribute('src', '/public/assets/images/natural-england-logo.jpg')
  })

  it('should show an agent or employee the full name, business name and address', async () => {
    const document = await load(agent)

    const details = document.body
    expect(details).toHaveTextContent(
      `Full name: ${certificateQuote.developerFullName}`
    )
    expect(details).toHaveTextContent(
      `Business name: ${commitmentCertificate.organisationName}`
    )
    expect(details).toHaveTextContent(
      'Address: Development Road, Development, DV1 6RP'
    )
  })

  it('should show an individual the full name and address without a business name', async () => {
    const document = await load(individual)

    const details = document.body
    expect(details).toHaveTextContent(
      `Full name: ${certificateQuote.developerFullName}`
    )
    expect(details).not.toHaveTextContent('Business name')
    expect(details).toHaveTextContent('Address:')
  })

  it('should show the reference, date of issue and the expiry date saved with the certificate', async () => {
    // Not six months after the issue date, so a date worked out by the page
    // would differ
    const document = await load({
      ...agent,
      commitmentCertificate: {
        ...commitmentCertificate,
        expiresOn: '2027-04-15'
      }
    })

    const details = document.body
    expect(details).toHaveTextContent(`NRL reference: ${reference}`)
    expect(details).toHaveTextContent(
      `Date of issue: ${certificateIssueDateText}`
    )
    expect(details).toHaveTextContent('Expiry date: 15 April 2027')
  })

  it('should date the certificate by the UK day, not the UTC day', async () => {
    const document = await load({
      ...agent,
      commitmentCertificate: {
        ...commitmentCertificate,
        createdAt: '2026-08-31T23:30:00.000Z'
      }
    })

    const details = document.body
    expect(details).toHaveTextContent(
      `Date of issue: ${certificateIssueDateText}`
    )
  })

  it('should show the EDP name saved with the certificate', async () => {
    const document = await load(agent)

    expect(
      getByText(document, `${certificateEdp.edpName}.`)
    ).toBeInTheDocument()
  })

  it('should show the certificate from a backend that sends no certificate object', async () => {
    const document = await load(certificateQuoteWithoutCertificateObject)

    expect(document.body).toHaveTextContent(
      `Expiry date: ${certificateExpiryDateText}`
    )
    expect(document.body).toHaveTextContent(
      `Business name: ${certificateQuote.organisation.name}`
    )
  })

  it('should show the total number of units', async () => {
    const document = await load(agent)

    expect(
      queryByText(
        document,
        new RegExp(
          `housing with a total of ${certificateEdp.levyGbp.units} units`
        )
      )
    ).toBeInTheDocument()
  })

  it('should show housing units of a thousand or more with a comma between the thousands', async () => {
    const document = await load({
      ...agent,
      commitmentCertificate: {
        ...commitmentCertificate,
        edps: [
          {
            ...certificateEdp,
            levyGbp: {
              ...certificateEdp.levyGbp,
              units: housingUnitsInThousands
            }
          }
        ]
      }
    })

    expect(
      queryByText(
        document,
        new RegExp(
          `housing with a total of ${housingUnitsInThousandsText} units`
        )
      )
    ).toBeInTheDocument()
  })

  describe('Red line boundary map', () => {
    it('should show a red line boundary heading and the map with the quote boundary', async () => {
      const document = await load(agent)

      expect(
        getByRole(document, 'heading', { level: 3, name: mapHeading })
      ).toBeInTheDocument()
      const map = document.getElementById(mapId)
      expect(map).toHaveAttribute(
        'data-existing-boundary-geojson',
        certificateQuote.boundary.geoJsonWgs84
      )
    })

    it('should pass a boundary with quotes and ampersands to the map unchanged', async () => {
      const geoJsonWgs84 = JSON.stringify({
        type: 'Feature',
        properties: { name: `O'Neill "Farm" & Sons` },
        geometry: boundaryGeojson.boundaryGeometryWgs84
      })

      const document = await load({
        ...agent,
        boundary: { ...certificateQuote.boundary, geoJsonWgs84 }
      })

      expect(document.getElementById(mapId)).toHaveAttribute(
        'data-existing-boundary-geojson',
        geoJsonWgs84
      )
    })

    it('should fit the map to the bounds of the boundary', async () => {
      const document = await load(agent)

      const map = document.getElementById(mapId)
      expect(map).toHaveAttribute(
        'data-existing-boundary-metadata',
        JSON.stringify({ bounds: unitSquareMapBounds })
      )
    })

    it('should ask for the black and white style, zoom buttons and no mouse zoom', async () => {
      const document = await load(agent)

      const map = document.getElementById(mapId)
      expect(map).toHaveAttribute('data-map-style-id', 'black-and-white')
      expect(map).toHaveAttribute('data-map-controls', 'zoom')
      expect(map).toHaveAttribute('data-map-mouse-zoom', 'off')
    })

    it('should keep the map and its heading inside the JavaScript-only wrapper', async () => {
      const document = await load(agent)

      const map = document.getElementById(mapId)
      expect(map.closest('.app-certificate__map')).toContainElement(
        getByRole(document, 'heading', { name: mapHeading })
      )
    })

    it('should load the map script and stylesheets', async () => {
      const document = await load(agent)

      expect(
        document.querySelector('script[src*="preview-map"]')
      ).toHaveAttribute('type', 'module')
      expect(
        document.querySelector(
          'link[href*="interactive-map/plugins/scale-bar/index.css"]'
        )
      ).toBeInTheDocument()
    })

    it.each([
      ['no boundary', { ...certificateQuote.boundary, geoJsonWgs84: null }],
      ['no boundary property', undefined],
      [
        'no positions in its boundary',
        {
          ...certificateQuote.boundary,
          geoJsonWgs84: '{"type":"GeometryCollection","geometries":[]}'
        }
      ]
    ])('should not show a map for a quote with %s', async (_name, boundary) => {
      const document = await load({ ...agent, boundary })

      expect(document.getElementById(mapId)).not.toBeInTheDocument()
      expect(
        queryByRole(document, 'heading', { name: mapHeading })
      ).not.toBeInTheDocument()
      expect(
        document.querySelector('script[src*="preview-map"]')
      ).not.toBeInTheDocument()
    })
  })

  it('should show the levy amounts excluding VAT', async () => {
    const document = await load(agent)

    expect(
      queryByText(document, `${certificateProvisionalAmountText} (plus VAT)`)
    ).toBeInTheDocument()
    expect(
      queryByText(
        document,
        `${certificateInflationAdjustedAmountText} (plus VAT)`
      )
    ).toBeInTheDocument()
  })

  it('should show the common nutrient wording', async () => {
    const document = await load(agent)

    expect(
      queryByRole(document, 'heading', { name: 'What this commitment enables' })
    ).toBeInTheDocument()
  })

  it('should show the save or print button, which opens the print dialog from client script', async () => {
    const document = await load(agent)

    expect(
      getByRole(document, 'button', { name: 'Save or print this certificate' })
    ).toHaveTextContent('Save or print this certificate')
  })

  it('should show the no-JavaScript print guidance, hidden by script', async () => {
    const document = await load(agent)

    expect(
      getByText(
        document,
        'Use your print option to save as a PDF or print this certificate.'
      )
    ).toHaveTextContent(
      'Use your print option to save as a PDF or print this certificate.'
    )
  })

  it.each([
    [
      'habitats regulations assessment (opens in new tab)',
      'https://www.gov.uk/guidance/habitats-regulations-assessments-protecting-a-european-site',
      '_blank'
    ],
    [
      'Read our guidance on cancelling your commitment (opens in new tab)',
      '#',
      '_blank'
    ],
    [
      'See guidance for local planning authorities on handling commitment certificates throughout the planning process (opens in new tab)',
      '#',
      '_blank'
    ],
    [
      'Find out about call charges (opens in new tab)',
      'https://www.gov.uk/call-charges',
      '_blank'
    ],
    [
      'enquiries@naturalengland.org.uk',
      'mailto:enquiries@naturalengland.org.uk',
      null
    ]
  ])('should link %s to %s', async (name, href, target) => {
    const document = await load(agent)

    const link = getByRole(document, 'link', { name })
    expect(link).toHaveAttribute('href', href)
    if (target) {
      expect(link).toHaveAttribute('target', target)
      expect(link).toHaveAttribute('rel', 'noreferrer noopener')
    } else {
      expect(link).not.toHaveAttribute('target')
    }
  })

  it('should return not found for a malformed reference', async () => {
    const response = await getResponse({
      server: getServer(),
      requestUrl: '/request-to-use/commitment-certificate/not-a-reference'
    })

    expect(response.statusCode).toBe(404)
  })

  it('should show the certificate for a lowercase reference', async () => {
    mockReadQuote(mswServer, agent)
    const document = await loadPage({
      requestUrl: pagePath.toLowerCase(),
      server: getServer(),
      cookie
    })

    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      pageHeading
    )
  })

  it('should return a signed-out visitor to the lowercase link after signing in', async () => {
    const lowercasePath = pagePath.toLowerCase()
    mockReadQuote(mswServer, agent)
    const challenge = await getResponse({
      server: getServer(),
      requestUrl: lowercasePath
    })
    expect(challenge.statusCode).toBe(302)
    expect(challenge.headers.location).toBe('/auth/sign-in')

    const { response, cookie: signedInCookie } = await signIn({
      cookie: getYarCookie(challenge)
    })
    expect(response.headers.location).toBe(lowercasePath)

    const document = await loadPage({
      requestUrl: lowercasePath,
      server: getServer(),
      cookie: signedInCookie
    })
    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      pageHeading
    )
  })

  it('should return not found for an unknown reference', async () => {
    mockGetQuoteError(mswServer, reference, 404)

    const response = await get()

    expect(response.statusCode).toBe(404)
  })

  it('should return not found for a quote that has no commitment certificate', async () => {
    mockReadQuote(mswServer, uncommittedQuote)

    const response = await get()

    expect(response.statusCode).toBe(404)
  })
})
