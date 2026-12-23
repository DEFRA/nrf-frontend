import { getByRole } from '@testing-library/dom'
import { setupTestServer } from '../../../test-utils/setup-test-server.js'
import { loadPage } from '../../../test-utils/load-page.js'
import { assertContactDetails } from '../../../test-utils/assert-contact-details.js'

describe('Delete quote confirmation page', () => {
  const getServer = setupTestServer()

  it('should render the page heading and title', async () => {
    const document = await loadPage({
      requestUrl: '/quote/delete-quote-confirmation',
      server: getServer()
    })
    expect(document.title).toBe(
      'Delete quote confirmation - Nature restoration levy - GOV.UK'
    )
    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      'Your details have been deleted'
    )
    expect(
      getByRole(document, 'link', { name: 'Get another quote' })
    ).toHaveAttribute('href', '/manage/start-page')
  })

  it('should show contact details for help with the nature restoration levy', async () => {
    const document = await loadPage({
      requestUrl: '/quote/delete-quote-confirmation',
      server: getServer()
    })
    assertContactDetails(document)
  })
})
