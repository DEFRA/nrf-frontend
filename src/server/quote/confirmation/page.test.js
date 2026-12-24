import { getByRole } from '@testing-library/dom'
import { JSDOM } from 'jsdom'
import { setupTestServer } from '../../../test-utils/setup-test-server.js'
import { setupMswServer } from '../../../test-utils/setup-msw-server.js'
import { loadPage } from '../../../test-utils/load-page.js'
import { mockReadQuote } from '../../../test-utils/mock-get-quote.js'
import { assertContactDetails } from '../../../test-utils/assert-contact-details.js'
import { failIfBackendCalled } from '../../../test-utils/fail-if-backend-called.js'

const mswServer = setupMswServer()

const reference = 'NRL-123456'
const requestUrl = `/quote/confirmation?reference=${reference}`

describe('Confirmation page', () => {
  const getServer = setupTestServer()

  it('should render the page heading and title', async () => {
    mockReadQuote(mswServer, { reference })
    const document = await loadPage({
      requestUrl,
      server: getServer()
    })
    expect(document.title).toBe(
      'Confirmation - Nature restoration levy - GOV.UK'
    )
    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      'Your details have been submitted'
    )
  })

  it('should show the reference number', async () => {
    mockReadQuote(mswServer, { reference })
    const document = await loadPage({
      requestUrl,
      server: getServer()
    })
    expect(getByRole(document, 'main')).toHaveTextContent(
      'NRL reference: NRL-123456'
    )
  })

  it('should show contact details for help with the nature restoration levy', async () => {
    mockReadQuote(mswServer, { reference })
    const document = await loadPage({
      requestUrl,
      server: getServer()
    })
    assertContactDetails(document)
  })

  describe('invalid reference', () => {
    // The page must reject the reference before calling the backend
    // — an empty reference would otherwise request /quotes/, the
    // list-all-quotes endpoint.
    it.each([
      ['empty', '/quote/confirmation?reference='],
      ['malformed', '/quote/confirmation?reference=not-a-reference'],
      ['missing', '/quote/confirmation']
    ])(
      'should return the 404 page and not call the backend for a %s reference',
      async (_label, url) => {
        failIfBackendCalled(mswServer, ['/quotes', '/quotes/'])

        const response = await getServer().inject({ method: 'GET', url })

        expect(response.statusCode).toBe(404)

        const { window } = new JSDOM(response.result)
        expect(
          getByRole(window.document, 'heading', { level: 1 })
        ).toHaveTextContent('Page not found')
      }
    )
  })
})
