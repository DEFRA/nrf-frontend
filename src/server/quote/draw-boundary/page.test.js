import { http, HttpResponse } from 'msw'
import { getByRole } from '@testing-library/dom'
import { config } from '../../../config/config.js'
import { setupTestServer } from '../../../test-utils/setup-test-server.js'
import { loadPage } from '../../../test-utils/load-page.js'
import { setupMswServer } from '../../../test-utils/setup-msw-server.js'
import { saveDrawnBoundary } from '../../../test-utils/save-drawn-boundary.js'
import { withValidQuoteSession } from '../../../test-utils/with-valid-quote-session.js'
import { submitForm } from '../../../test-utils/submit-form.js'
import { drawnPolygon } from '../../../test-utils/fixtures/boundary-map-geojson.js'
import {
  boundaryGeojson,
  boundaryGeojsonWithEdp,
  boundaryGeojsonWithExcludedArea,
  edpId,
  redrawnBoundaryGeojsonWithEdp,
  unitSquareMapBounds
} from '../../../test-utils/fixtures/boundary-geojson.js'

const mswServer = setupMswServer()

describe('Draw boundary page', () => {
  const getServer = setupTestServer()

  it('should render map page elements', async () => {
    const cookie = await withValidQuoteSession(getServer())
    const document = await loadPage({
      requestUrl: '/quote/draw-boundary',
      server: getServer(),
      cookie
    })

    const hiddenHeading = getByRole(document, 'heading', { level: 1 })
    expect(hiddenHeading).toHaveTextContent('Draw your boundary on a map')
    expect(hiddenHeading).toHaveClass('govuk-visually-hidden')

    const footer = document.querySelector('.govuk-footer')
    expect(footer).not.toBeInTheDocument()

    const phaseBanner = document.querySelector('.govuk-phase-banner')
    expect(phaseBanner).not.toBeInTheDocument()

    const mapEl = document.getElementById('draw-boundary-map')
    expect(mapEl).toBeInTheDocument()
    expect(mapEl).toHaveAttribute('data-map-style-url')
    expect(mapEl).toHaveAttribute(
      'data-save-and-continue-url',
      '/quote/draw-boundary/save'
    )
    expect(mapEl).toHaveAttribute('data-existing-boundary-geojson', 'null')
    expect(mapEl).toHaveAttribute('data-back-link-path', '/quote/boundary-type')

    const mapCss = document.querySelector(
      'link[href*="interactive-map/interactive-map.css"]'
    )
    expect(mapCss).toBeInTheDocument()

    const mapStylesCss = document.querySelector(
      'link[href*="interactive-map/plugins/map-styles/index.css"]'
    )
    expect(mapStylesCss).toBeInTheDocument()

    const datasetsCss = document.querySelector(
      'link[href*="interactive-map/plugins/datasets/index.css"]'
    )
    expect(datasetsCss).toBeInTheDocument()

    const scaleBarCss = document.querySelector(
      'link[href*="interactive-map/plugins/scale-bar/index.css"]'
    )
    expect(scaleBarCss).toBeInTheDocument()

    const mapKeyCss = document.querySelector(
      'link[href*="interactive-map/plugins/map-key/index.css"]'
    )
    expect(mapKeyCss).toBeInTheDocument()

    const drawCss = document.querySelector(
      'link[href*="interactive-map/plugins/draw/index.css"]'
    )
    expect(drawCss).toBeInTheDocument()

    const mapScript = document.querySelector('script[src*="draw-boundary-map"]')
    expect(mapScript).toBeInTheDocument()
    expect(mapScript).toHaveAttribute(
      'src',
      expect.stringContaining('draw-boundary-map')
    )
  })

  it('populates map element dataset attributes from cached boundaryGeojson session data', async () => {
    let cookie = await withValidQuoteSession(getServer())
    ;({ cookie } = await saveDrawnBoundary({
      server: getServer(),
      mswServer,
      drawBoundaryPath: '/quote/draw-boundary',
      boundaryGeojson: boundaryGeojsonWithEdp,
      cookie
    }))

    const document = await loadPage({
      requestUrl: '/quote/draw-boundary',
      server: getServer(),
      cookie
    })

    const mapEl = document.getElementById('draw-boundary-map')
    expect(mapEl).toBeInTheDocument()
    expect(mapEl).toHaveAttribute(
      'data-existing-boundary-geojson',
      JSON.stringify(boundaryGeojsonWithEdp.boundaryGeometryWgs84)
    )
    expect(mapEl).toHaveAttribute(
      'data-existing-boundary-metadata',
      JSON.stringify({
        ...boundaryGeojsonWithEdp.boundaryMetadata,
        bounds: unitSquareMapBounds
      })
    )
  })

  it('keeps change mode in the back link and save URL when loaded with change=true', async () => {
    const cookie = await withValidQuoteSession(getServer())
    const document = await loadPage({
      requestUrl: '/quote/draw-boundary?change=true',
      server: getServer(),
      cookie
    })

    const mapEl = document.getElementById('draw-boundary-map')
    expect(mapEl).toHaveAttribute(
      'data-back-link-path',
      '/quote/boundary-type?change=true'
    )
    expect(mapEl).toHaveAttribute(
      'data-save-and-continue-url',
      '/quote/draw-boundary/save?change=true'
    )
  })

  /**
   * @param {string} cookie
   * @returns {Promise<string | null>} the boundary the draw page starts from, as its map attribute holds it
   */
  const savedBoundaryAttribute = async (cookie) => {
    const document = await loadPage({
      requestUrl: '/quote/draw-boundary',
      server: getServer(),
      cookie
    })
    return document
      .getElementById('draw-boundary-map')
      .getAttribute('data-existing-boundary-geojson')
  }

  it.each([
    ['intersects an EDP', boundaryGeojsonWithEdp, '', '/quote/email'],
    [
      'intersects an EDP, in change mode',
      boundaryGeojsonWithEdp,
      '?change=true',
      '/quote/check-your-answers'
    ],
    [
      'is in an excluded area',
      boundaryGeojsonWithExcludedArea,
      '',
      '/quote/excluded-area'
    ],
    [
      'is in an excluded area, in change mode',
      boundaryGeojsonWithExcludedArea,
      '?change=true',
      '/quote/excluded-area?change=true'
    ],
    ['is outside every EDP', boundaryGeojson, '', '/quote/not-in-edp'],
    [
      'is outside every EDP, in change mode',
      boundaryGeojson,
      '?change=true',
      '/quote/not-in-edp?change=true'
    ]
  ])(
    'saves the checked boundary and redirects when it %s',
    async (_description, checkedBoundary, query, location) => {
      const { response, cookie } = await saveDrawnBoundary({
        server: getServer(),
        mswServer,
        drawBoundaryPath: '/quote/draw-boundary',
        boundaryGeojson: checkedBoundary,
        cookie: await withValidQuoteSession(getServer()),
        query
      })

      expect(response.statusCode).toBe(303)
      expect(response.headers.location).toBe(location)
      expect(await savedBoundaryAttribute(cookie)).toBe(
        JSON.stringify(checkedBoundary.boundaryGeometryWgs84)
      )
    }
  )

  it('saves the checked boundary, not a boundary posted by the browser', async () => {
    const { response, cookie } = await saveDrawnBoundary({
      server: getServer(),
      mswServer,
      drawBoundaryPath: '/quote/draw-boundary',
      boundaryGeojson: boundaryGeojsonWithEdp,
      cookie: await withValidQuoteSession(getServer()),
      formData: { boundaryGeojson: redrawnBoundaryGeojsonWithEdp }
    })

    expect(response.headers.location).toBe('/quote/email')
    expect(await savedBoundaryAttribute(cookie)).toBe(
      JSON.stringify(boundaryGeojsonWithEdp.boundaryGeometryWgs84)
    )
  })

  it('returns to the draw page when no boundary has been checked', async () => {
    const cookie = await withValidQuoteSession(getServer())

    const { response } = await submitForm({
      requestUrl: '/quote/draw-boundary/save?change=true',
      server: getServer(),
      formData: { boundaryGeojson: boundaryGeojsonWithEdp },
      cookie
    })

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe('/quote/draw-boundary?change=true')
    expect(await savedBoundaryAttribute(cookie)).toBe('null')
  })

  it('saves a checked boundary only once', async () => {
    const saved = await saveDrawnBoundary({
      server: getServer(),
      mswServer,
      drawBoundaryPath: '/quote/draw-boundary',
      boundaryGeojson: boundaryGeojsonWithEdp,
      cookie: await withValidQuoteSession(getServer())
    })

    const { response } = await submitForm({
      requestUrl: '/quote/draw-boundary/save',
      server: getServer(),
      formData: {},
      cookie: saved.cookie
    })

    expect(response.headers.location).toBe('/quote/draw-boundary')
  })

  it('rejects a save that posts anything but the boundary', async () => {
    const { response } = await submitForm({
      requestUrl: '/quote/draw-boundary/save',
      server: getServer(),
      formData: { somethingElse: 'x' },
      cookie: await withValidQuoteSession(getServer())
    })

    expect(response.statusCode).toBe(400)
  })

  it('returns to the draw page when the latest check failed', async () => {
    const saved = await saveDrawnBoundary({
      server: getServer(),
      mswServer,
      drawBoundaryPath: '/quote/draw-boundary',
      boundaryGeojson: boundaryGeojsonWithEdp,
      cookie: await withValidQuoteSession(getServer())
    })
    mswServer.use(
      http.post(`${config.get('backend').apiUrl}/boundary/check`, () =>
        HttpResponse.json(
          { error: 'self_intersecting_geometry' },
          { status: 400 }
        )
      )
    )
    const checked = await submitForm({
      requestUrl: '/quote/draw-boundary/check',
      server: getServer(),
      formData: { geometry: drawnPolygon },
      cookie: saved.cookie
    })

    const { response } = await submitForm({
      requestUrl: '/quote/draw-boundary/save',
      server: getServer(),
      formData: {},
      cookie: checked.cookie
    })

    expect(checked.response.statusCode).toBe(400)
    expect(response.headers.location).toBe('/quote/draw-boundary')
    expect(await savedBoundaryAttribute(saved.cookie)).toBe(
      JSON.stringify(boundaryGeojsonWithEdp.boundaryGeometryWgs84)
    )
  })

  it('accepts a checked EDP with a label and no overlap figures', async () => {
    const { response } = await saveDrawnBoundary({
      server: getServer(),
      mswServer,
      drawBoundaryPath: '/quote/draw-boundary',
      boundaryGeojson: {
        ...boundaryGeojson,
        intersectingEdps: [{ label: 'EDP 1', edpId }]
      },
      cookie: await withValidQuoteSession(getServer())
    })

    expect(response.headers.location).toBe('/quote/email')
  })

  it.each([
    ['an EDP with no label', { intersectingEdps: [{ edpId }] }],
    [
      'an EDP with a non-string label',
      { intersectingEdps: [{ label: 42, edpId }] }
    ],
    [
      'an EDP with a null label',
      { intersectingEdps: [{ label: null, edpId }] }
    ],
    ['an EDP with no EDP id', { intersectingEdps: [{ label: 'EDP 1' }] }],
    [
      'an EDP with a non-numeric overlap figure',
      { intersectingEdps: [{ label: 'EDP 1', edpId, overlap_area_ha: 'a' }] }
    ],
    ['no intersectingEdps', { intersectingEdps: undefined }],
    ['no intersectingExcludedAreas', { intersectingExcludedAreas: undefined }],
    ['no boundaryGeometryWgs84', { boundaryGeometryWgs84: undefined }],
    ['no boundaryMetadata', { boundaryMetadata: undefined }],
    ['no boundaryGeometryOriginal', { boundaryGeometryOriginal: undefined }]
  ])(
    'does not save a checked boundary with %s',
    async (_description, override) => {
      const cookie = await withValidQuoteSession(getServer())

      const saved = await saveDrawnBoundary({
        server: getServer(),
        mswServer,
        drawBoundaryPath: '/quote/draw-boundary',
        boundaryGeojson: { ...boundaryGeojson, ...override },
        cookie
      })

      expect(saved.response.headers.location).toBe('/quote/draw-boundary')
      expect(await savedBoundaryAttribute(saved.cookie)).toBe('null')
    }
  )
})
