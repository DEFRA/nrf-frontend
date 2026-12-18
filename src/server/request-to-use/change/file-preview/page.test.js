import { getAllByRole, getByRole } from '@testing-library/dom'
import { setupTestServer } from '../../../../test-utils/setup-test-server.js'
import { setupMswServer } from '../../../../test-utils/setup-msw-server.js'
import {
  setupSeededRequestToUseServer,
  seedRequestToUseSessionWith
} from '../../../../test-utils/setup-seeded-request-to-use-server.js'
import { getResponse } from '../../../../test-utils/get-response.js'
import { loadPage } from '../../../../test-utils/load-page.js'
import { submitForm } from '../../../../test-utils/submit-form.js'
import { saveDrawnBoundary } from '../../../../test-utils/save-drawn-boundary.js'
import { withCompleteQuoteSession } from '../../../../test-utils/with-complete-quote-session.js'
import {
  boundaryGeojson,
  boundaryGeojsonWithExcludedArea,
  redrawnBoundaryGeojsonWithEdp
} from '../../../../test-utils/fixtures/boundary-geojson.js'
import { acceptedRequest } from '../../../../test-utils/fixtures/check-your-answers-sessions.js'
import { checkUploadedBoundary } from '../../../../test-utils/check-uploaded-boundary.js'

const mswServer = setupMswServer()

describe('Change file preview page', () => {
  const getServer = setupTestServer()
  const getSeededServer = setupSeededRequestToUseServer()
  const pagePath = '/request-to-use/change/file-preview'
  const reviewQuoteDetailsPath = '/request-to-use/review-quote-details'
  let seededSession = null

  beforeAll(() => {
    seedRequestToUseSessionWith(getServer(), () => seededSession)
  })

  beforeEach(() => {
    seededSession = null
  })

  // Seeds an accepted levy over a complete quote session, then checks an
  // upload whose check returns the given boundary
  const uploadAfterAcceptingLevy = async (geojson) => {
    seededSession = acceptedRequest
    const cookie = await withCompleteQuoteSession(getServer())
    seededSession = null
    await checkUploadedBoundary({
      server: getServer(),
      mswServer,
      geojson,
      cookie
    })
    return cookie
  }

  const getAcceptLevyResponse = (cookie) =>
    getResponse({
      server: getServer(),
      requestUrl: '/request-to-use/accept-levy',
      cookie
    })

  it('should redirect to the start page when there is no request to use session', async () => {
    const response = await getResponse({
      server: getServer(),
      requestUrl: pagePath,
      cookie: await withCompleteQuoteSession(getServer())
    })

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe('/manage/start-page')
  })

  it('should show the boundary preview with retry links inside the change alias', async () => {
    const cookie = await withCompleteQuoteSession(getSeededServer())

    const document = await loadPage({
      requestUrl: pagePath,
      server: getSeededServer(),
      cookie
    })

    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      'Your uploaded red line boundary file'
    )
    expect(getByRole(document, 'link', { name: 'Back' })).toHaveAttribute(
      'href',
      '/request-to-use/change/upload-boundary'
    )
    for (const link of getAllByRole(document, 'link', {
      name: 'Upload a new file or draw on a map'
    })) {
      expect(link).toHaveAttribute(
        'href',
        '/request-to-use/change/boundary-type'
      )
    }
    expect(
      getByRole(document, 'button', { name: 'Save and continue' })
    ).toBeInTheDocument()
  })

  it('should return to the review page when the boundary is saved', async () => {
    const { response } = await submitForm({
      requestUrl: pagePath,
      server: getSeededServer(),
      formData: {},
      cookie: await withCompleteQuoteSession(getSeededServer())
    })

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(reviewQuoteDetailsPath)
  })

  it('should drop out to the change excluded area page when the saved boundary is in an exclusion zone', async () => {
    const seededServer = getSeededServer()
    const cookie = await withCompleteQuoteSession(seededServer)
    // Replace the complete session's EDP boundary with an excluded one, as an
    // upload whose boundary check found an exclusion zone would have cached.
    await saveDrawnBoundary({
      server: seededServer,
      mswServer,
      drawBoundaryPath: '/request-to-use/change/draw-boundary',
      boundaryGeojson: boundaryGeojsonWithExcludedArea,
      cookie
    })

    const response = await getResponse({
      server: seededServer,
      requestUrl: pagePath,
      cookie
    })

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe(
      '/request-to-use/change/excluded-area'
    )
  })

  it('should drop out to the change not in EDP page when the uploaded boundary misses every EDP', async () => {
    const seededServer = getSeededServer()
    const cookie = await withCompleteQuoteSession(seededServer)
    // Replace the complete session's EDP boundary with one outside every EDP,
    // as an upload whose boundary check found no EDP would have cached.
    await saveDrawnBoundary({
      server: seededServer,
      mswServer,
      drawBoundaryPath: '/request-to-use/change/draw-boundary',
      boundaryGeojson,
      cookie
    })

    const response = await getResponse({
      server: seededServer,
      requestUrl: pagePath,
      cookie
    })

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe('/request-to-use/change/not-in-edp')
  })

  it('should drop out to the change not in EDP page when the saved boundary misses every EDP', async () => {
    const seededServer = getSeededServer()
    const cookie = await withCompleteQuoteSession(seededServer)
    // Replace the complete session's EDP boundary with one outside every EDP.
    await saveDrawnBoundary({
      server: seededServer,
      mswServer,
      drawBoundaryPath: '/request-to-use/change/draw-boundary',
      boundaryGeojson,
      cookie
    })

    const { response } = await submitForm({
      requestUrl: pagePath,
      server: seededServer,
      formData: {},
      cookie
    })

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe('/request-to-use/change/not-in-edp')
  })

  it('should clear the levy when a new uploaded boundary is saved', async () => {
    const cookie = await uploadAfterAcceptingLevy(redrawnBoundaryGeojsonWithEdp)

    const { response } = await submitForm({
      requestUrl: pagePath,
      server: getServer(),
      formData: {},
      cookie
    })

    expect(response.headers.location).toBe(reviewQuoteDetailsPath)
    const acceptLevyResponse = await getAcceptLevyResponse(cookie)
    expect(acceptLevyResponse.headers.location).toBe(reviewQuoteDetailsPath)
  })

  it('should clear the levy when an uploaded boundary drops out', async () => {
    const cookie = await uploadAfterAcceptingLevy(
      boundaryGeojsonWithExcludedArea
    )

    const response = await getResponse({
      server: getServer(),
      requestUrl: pagePath,
      cookie
    })

    expect(response.headers.location).toBe(
      '/request-to-use/change/excluded-area'
    )
    const acceptLevyResponse = await getAcceptLevyResponse(cookie)
    expect(acceptLevyResponse.headers.location).toBe(reviewQuoteDetailsPath)
  })
})
