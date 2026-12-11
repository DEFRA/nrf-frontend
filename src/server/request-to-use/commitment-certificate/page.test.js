import {
  getByRole,
  getByText,
  queryByRole,
  queryByText
} from '@testing-library/dom'
import { setupTestServer } from '../../../test-utils/setup-test-server.js'
import { loadPage } from '../../../test-utils/load-page.js'
import { getResponse } from '../../../test-utils/get-response.js'
import { setupMswServer } from '../../../test-utils/setup-msw-server.js'
import {
  mockGetQuoteError,
  mockReadQuote
} from '../../../test-utils/mock-get-quote.js'
import {
  boundaryGeojson,
  unitSquareMapBounds
} from '../../../test-utils/fixtures/boundary-geojson.js'
import {
  certificateQuote,
  fullQuote
} from '../../../test-utils/fixtures/quote.js'

const { reference } = certificateQuote
const pagePath = `/request-to-use/commitment-certificate/${reference}`
const mapId = 'certificate-boundary-map'
const mapHeading = 'Red line boundary'
const pageHeading = 'Nature restoration levy – commitment certificate'

const agent = certificateQuote
const individual = { ...certificateQuote, organisation: null }

describe('Commitment certificate page', () => {
  const getServer = setupTestServer()
  const mswServer = setupMswServer()

  const load = async (quote) => {
    mockReadQuote(mswServer, quote)
    return loadPage({ requestUrl: pagePath, server: getServer() })
  }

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

    const details = document.querySelector('.app-certificate__body p')
    expect(details).toHaveTextContent(
      `Full name: ${certificateQuote.developerFullName}`
    )
    expect(details).toHaveTextContent(
      `Business name: ${certificateQuote.organisation.name}`
    )
    expect(details).toHaveTextContent(
      'Address: Development Road, Development, DV1 6RP'
    )
  })

  it('should show an individual the full name and address without a business name', async () => {
    const document = await load(individual)

    const details = document.querySelector('.app-certificate__body p')
    expect(details).toHaveTextContent(
      `Full name: ${certificateQuote.developerFullName}`
    )
    expect(details).not.toHaveTextContent('Business name')
    expect(details).toHaveTextContent('Address:')
  })

  it('should show the reference, date of issue and an expiry date 6 months later', async () => {
    const document = await load(agent)

    const details = document.querySelector('.app-certificate__body p')
    expect(details).toHaveTextContent(`NRL reference: ${reference}`)
    expect(details).toHaveTextContent('Date of issue: 1 September 2026')
    expect(details).toHaveTextContent('Expiry date: 1 March 2027')
  })

  it('should date the certificate by the UK day, not the UTC day', async () => {
    const document = await load({
      ...agent,
      commitmentCertificateCreatedAt: '2026-08-31T23:30:00.000Z'
    })

    const details = document.querySelector('.app-certificate__body p')
    expect(details).toHaveTextContent('Date of issue: 1 September 2026')
    expect(details).toHaveTextContent('Expiry date: 1 March 2027')
  })

  it('should show the total number of units', async () => {
    const document = await load(agent)

    expect(
      queryByText(
        document,
        new RegExp(
          `housing with a total of ${certificateQuote.edps[0].levyGbp.units} units`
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

    expect(queryByText(document, '£4,500 (plus VAT)')).toBeInTheDocument()
    expect(queryByText(document, '£4,725.50 (plus VAT)')).toBeInTheDocument()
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

  it('should return not found for an unknown reference', async () => {
    mockGetQuoteError(mswServer, reference, 404)

    const response = await getResponse({
      server: getServer(),
      requestUrl: pagePath
    })

    expect(response.statusCode).toBe(404)
  })

  it('should return not found for a quote that has no commitment certificate', async () => {
    mockReadQuote(mswServer, {
      ...fullQuote,
      reference,
      commitmentCertificateCreatedAt: null
    })

    const response = await getResponse({
      server: getServer(),
      requestUrl: pagePath
    })

    expect(response.statusCode).toBe(404)
  })
})
