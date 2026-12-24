import { http, HttpResponse } from 'msw'
import { getByRole } from '@testing-library/dom'
import { config } from '../../../../config/config.js'
import { setupTestServer } from '../../../../test-utils/setup-test-server.js'
import { setupSeededRequestToUseServer } from '../../../../test-utils/setup-seeded-request-to-use-server.js'
import { setupMswServer } from '../../../../test-utils/setup-msw-server.js'
import { getResponse } from '../../../../test-utils/get-response.js'
import { loadPage } from '../../../../test-utils/load-page.js'
import { submitForm } from '../../../../test-utils/submit-form.js'
import { drawnPolygon } from '../../../../test-utils/fixtures/boundary-map-geojson.js'
import { saveDrawnBoundary } from '../../../../test-utils/save-drawn-boundary.js'
import { withCompleteQuoteSession } from '../../../../test-utils/with-complete-quote-session.js'
import {
  boundaryGeojson,
  boundaryGeojsonWithEdp,
  boundaryGeojsonWithExcludedArea
} from '../../../../test-utils/fixtures/boundary-geojson.js'

const mswServer = setupMswServer()

describe('Change draw boundary page', () => {
  const getServer = setupTestServer()
  const getSeededServer = setupSeededRequestToUseServer()
  const reviewQuoteDetailsPath = '/request-to-use/review-quote-details'

  it('should redirect to the start page when there is no request to use session', async () => {
    const response = await getResponse({
      server: getServer(),
      requestUrl: '/request-to-use/change/draw-boundary',
      cookie: await withCompleteQuoteSession(getServer())
    })

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe('/manage/start-page')
  })

  it('should point the map at the change alias endpoints', async () => {
    const cookie = await withCompleteQuoteSession(getSeededServer())

    const document = await loadPage({
      requestUrl: '/request-to-use/change/draw-boundary',
      server: getSeededServer(),
      cookie
    })

    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      'Draw your boundary on a map'
    )

    const mapEl = document.getElementById('draw-boundary-map')
    // The saved boundary must reach the map: a redraw starts from the geometry
    // cached in the quote session (seeded nested in the check-response shape).
    expect(mapEl.getAttribute('data-existing-boundary-geojson')).not.toBe(
      'null'
    )
    expect(mapEl).toHaveAttribute(
      'data-boundary-validation-url',
      '/request-to-use/change/draw-boundary/check'
    )
    expect(mapEl).toHaveAttribute(
      'data-save-and-continue-url',
      '/request-to-use/change/draw-boundary/save'
    )
    expect(mapEl).toHaveAttribute(
      'data-back-link-path',
      '/request-to-use/change/boundary-type'
    )
  })

  it('should return to the review page when a drawn boundary is saved', async () => {
    const { response } = await saveDrawnBoundary({
      server: getSeededServer(),
      mswServer,
      drawBoundaryPath: '/request-to-use/change/draw-boundary',
      boundaryGeojson: boundaryGeojsonWithEdp,
      cookie: await withCompleteQuoteSession(getSeededServer())
    })

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(reviewQuoteDetailsPath)
  })

  it('should drop out to the change excluded area page when a drawn boundary intersects one', async () => {
    const { response } = await saveDrawnBoundary({
      server: getSeededServer(),
      mswServer,
      drawBoundaryPath: '/request-to-use/change/draw-boundary',
      boundaryGeojson: boundaryGeojsonWithExcludedArea,
      cookie: await withCompleteQuoteSession(getSeededServer())
    })

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(
      '/request-to-use/change/excluded-area'
    )
  })

  it('should drop out to the change not in EDP page when a drawn boundary misses every EDP', async () => {
    const { response } = await saveDrawnBoundary({
      server: getSeededServer(),
      mswServer,
      drawBoundaryPath: '/request-to-use/change/draw-boundary',
      boundaryGeojson,
      cookie: await withCompleteQuoteSession(getSeededServer())
    })

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe('/request-to-use/change/not-in-edp')
  })

  it('should return to the change draw page when no boundary has been checked', async () => {
    const { response } = await submitForm({
      requestUrl: '/request-to-use/change/draw-boundary/save',
      server: getSeededServer(),
      formData: {},
      cookie: await withCompleteQuoteSession(getSeededServer())
    })

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(
      '/request-to-use/change/draw-boundary'
    )
  })

  it('should validate drawn geometry through the check endpoint', async () => {
    const backendUrl = config.get('backend').apiUrl
    mswServer.use(
      http.post(`${backendUrl}/boundary/check`, () =>
        HttpResponse.json(boundaryGeojsonWithEdp)
      )
    )
    const cookie = await withCompleteQuoteSession(getSeededServer())

    const response = await getSeededServer().inject({
      method: 'POST',
      url: '/request-to-use/change/draw-boundary/check',
      headers: { cookie },
      payload: { geometry: drawnPolygon }
    })

    expect(response.statusCode).toBe(200)
    expect(JSON.parse(response.payload)).toEqual(boundaryGeojsonWithEdp)
  })
})
