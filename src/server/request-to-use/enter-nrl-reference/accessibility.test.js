// @vitest-environment jsdom
import { setupTestServer } from '../../../test-utils/setup-test-server.js'
import { loadPage } from '../../../test-utils/load-page.js'
import { submitForm } from '../../../test-utils/submit-form.js'
import { withValidRetrieveQuoteSession } from '../../../test-utils/with-valid-retrieve-quote-session.js'
import { runAxeChecks } from '../../../test-utils/axe-helper.js'

describe('Enter your NRL reference page accessibility checks', () => {
  const getServer = setupTestServer()
  let sessionCookie

  beforeEach(async () => {
    sessionCookie = await withValidRetrieveQuoteSession(getServer())
  })

  it('should have no HTML accessibility issues after an invalid form submission', async () => {
    const { cookie } = await submitForm({
      requestUrl: '/request-to-use/enter-nrl-reference',
      server: getServer(),
      formData: { nrlReference: '' },
      cookie: sessionCookie
    })
    const document = await loadPage({
      requestUrl: '/request-to-use/enter-nrl-reference',
      server: getServer(),
      cookie
    })
    await runAxeChecks(document.documentElement)
  })
})
