import { getByRole } from '@testing-library/dom'
import { setupTestServer } from '../../../../test-utils/setup-test-server.js'
import { setupSeededRequestToUseServer } from '../../../../test-utils/setup-seeded-request-to-use-server.js'
import { setupMswServer } from '../../../../test-utils/setup-msw-server.js'
import { getResponse } from '../../../../test-utils/get-response.js'
import { loadPage } from '../../../../test-utils/load-page.js'
import { saveDrawnBoundary } from '../../../../test-utils/save-drawn-boundary.js'
import { mergeCookies } from '../../../../test-utils/merge-cookies.js'
import { withCompleteQuoteSession } from '../../../../test-utils/with-complete-quote-session.js'
import {
  mockReadQuote,
  mockRedeemToken
} from '../../../../test-utils/mock-get-quote.js'
import { savedQuote } from '../../../../test-utils/fixtures/saved-quote.js'
import { magicLinkToken } from '../../../../test-utils/fixtures/magic-link-token.js'
import { boundaryGeojson } from '../../../../test-utils/fixtures/boundary-geojson.js'

const mswServer = setupMswServer()

const magicLink = `/request-to-use/retrieve/${savedQuote.reference}/${magicLinkToken}`
const pageHeading = 'Nature restoration levy is not available in this area'

describe('Change not in EDP page', () => {
  const getServer = setupTestServer()
  const getSeededServer = setupSeededRequestToUseServer()

  it('should redirect to the start page when there is no request to use session', async () => {
    const response = await getResponse({
      server: getServer(),
      requestUrl: '/request-to-use/change/not-in-edp',
      cookie: await withCompleteQuoteSession(getServer())
    })

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe('/manage/start-page')
  })

  it('should render the dropout page whenever the review quote session is valid', async () => {
    const document = await loadPage({
      requestUrl: '/request-to-use/change/not-in-edp',
      server: getSeededServer(),
      cookie: await withCompleteQuoteSession(getSeededServer())
    })

    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      pageHeading
    )
    // The complete quote session's boundary was drawn, so back returns to the
    // change alias's map.
    expect(getByRole(document, 'link', { name: 'Back' })).toHaveAttribute(
      'href',
      '/request-to-use/change/draw-boundary'
    )
  })

  it('should render for a real magic link session after a redrawn boundary misses every EDP', async () => {
    mockRedeemToken(mswServer)
    mockReadQuote(mswServer, savedQuote)

    const { headers } = await getResponse({
      server: getServer(),
      requestUrl: magicLink
    })
    const cookie = mergeCookies(null, headers['set-cookie'])

    const { response, cookie: postCookie } = await saveDrawnBoundary({
      server: getServer(),
      mswServer,
      drawBoundaryPath: '/request-to-use/change/draw-boundary',
      boundaryGeojson,
      cookie
    })
    expect(response.headers.location).toBe('/request-to-use/change/not-in-edp')

    const document = await loadPage({
      requestUrl: '/request-to-use/change/not-in-edp',
      server: getServer(),
      cookie: postCookie
    })

    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      pageHeading
    )
    // The saved quote's boundary was uploaded, so back returns to the change
    // alias's upload page.
    expect(getByRole(document, 'link', { name: 'Back' })).toHaveAttribute(
      'href',
      '/request-to-use/change/upload-boundary'
    )
  })
})
