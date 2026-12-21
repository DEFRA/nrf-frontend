import { describe, it, expect } from 'vitest'
import { http, HttpResponse } from 'msw'
import { config } from '../../../config/config.js'
import { routePath } from './routes.js'
import { routePath as routePathConfirmation } from '../confirmation/routes.js'
import { setupTestServer } from '../../../test-utils/setup-test-server.js'
import { setupMswServer } from '../../../test-utils/setup-msw-server.js'
import { saveDrawnBoundary } from '../../../test-utils/save-drawn-boundary.js'
import { submitForm } from '../../../test-utils/submit-form.js'
import { withValidQuoteSession } from '../../../test-utils/with-valid-quote-session.js'
import { withCompleteQuoteSession } from '../../../test-utils/with-complete-quote-session.js'
import {
  boundaryGeojson,
  boundaryGeojsonWithExcludedArea,
  redrawnBoundaryGeojsonWithEdp
} from '../../../test-utils/fixtures/boundary-geojson.js'
import { fullQuote } from '../../../test-utils/fixtures/quote.js'

const checkYourAnswersPath = '/quote/check-your-answers'
const { reference: nrlReference } = fullQuote

const backendUrl = config.get('backend').apiUrl
const MAX = config.get('sessionRateLimit.maxRequestsPerSession')

const mswServer = setupMswServer()

describe('quoteSubmitController', () => {
  const getServer = setupTestServer()
  let sessionCookie

  beforeEach(async () => {
    sessionCookie = await withValidQuoteSession(getServer())
    mswServer.use(
      http.post(`${backendUrl}/quotes`, () =>
        HttpResponse.json({ reference: nrlReference })
      )
    )
  })

  it('redirects to the confirmation page on successful submit', async () => {
    const { response } = await submitForm({
      requestUrl: routePath,
      server: getServer(),
      formData: {},
      cookie: await withCompleteQuoteSession(getServer())
    })

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(
      `${routePathConfirmation}?reference=${nrlReference}`
    )
  })

  it('submits the new boundary when the user changes it before submitting', async () => {
    const submittedQuotes = []
    mswServer.use(
      http.post(`${backendUrl}/quotes`, async ({ request }) => {
        submittedQuotes.push(await request.json())
        return HttpResponse.json({ reference: nrlReference })
      })
    )
    const changed = await saveDrawnBoundary({
      server: getServer(),
      mswServer,
      drawBoundaryPath: '/quote/draw-boundary',
      boundaryGeojson: redrawnBoundaryGeojsonWithEdp,
      cookie: await withCompleteQuoteSession(getServer()),
      query: '?change=true'
    })
    expect(changed.response.headers.location).toBe(checkYourAnswersPath)

    const { response } = await submitForm({
      requestUrl: checkYourAnswersPath,
      server: getServer(),
      formData: {},
      cookie: changed.cookie
    })

    expect(response.statusCode).toBe(303)
    expect(submittedQuotes).toEqual([
      expect.objectContaining({
        boundaryGeojson: redrawnBoundaryGeojsonWithEdp
      })
    ])
  })

  it.each([
    [
      'the excluded area dropout when the saved boundary is in an exclusion zone',
      boundaryGeojsonWithExcludedArea,
      '/quote/excluded-area?fromSummary=true'
    ],
    [
      'the not in EDP dropout when the saved boundary misses every EDP',
      boundaryGeojson,
      '/quote/not-in-edp?fromSummary=true'
    ]
  ])(
    'redirects to %s without submitting the quote',
    async (_, boundaryGeojsonFixture, location) => {
      const quoteSubmissions = []
      mswServer.use(
        http.post(`${backendUrl}/quotes`, () => {
          quoteSubmissions.push(true)
          return HttpResponse.json({ reference: nrlReference })
        })
      )

      const { response } = await submitForm({
        requestUrl: checkYourAnswersPath,
        server: getServer(),
        formData: {},
        cookie: await withCompleteQuoteSession(
          getServer(),
          boundaryGeojsonFixture
        )
      })

      expect(response.statusCode).toBe(303)
      expect(response.headers.location).toBe(location)
      expect(quoteSubmissions).toEqual([])
    }
  )

  it('returns 429 once the session has hit the request limit', async () => {
    for (let i = 0; i < MAX; i++) {
      await submitForm({
        requestUrl: routePath,
        server: getServer(),
        formData: {},
        cookie: sessionCookie
      })
    }

    const { response } = await submitForm({
      requestUrl: routePath,
      server: getServer(),
      formData: {},
      cookie: sessionCookie
    })

    expect(response.statusCode).toBe(429)
  })
})
