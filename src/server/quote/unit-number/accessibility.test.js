// @vitest-environment jsdom
import { setupTestServer } from '../../../test-utils/setup-test-server.js'
import { loadPage } from '../../../test-utils/load-page.js'
import { submitForm } from '../../../test-utils/submit-form.js'
import { runAxeChecks } from '../../../test-utils/axe-helper.js'
import { withValidQuoteSession } from '../../../test-utils/with-valid-quote-session.js'

describe('Residential units page accessibility checks', () => {
  const getServer = setupTestServer()

  it('should have no HTML accessibility issues after an invalid form submission', async () => {
    const cookie = await withValidQuoteSession(getServer())
    const { cookie: updatedCookie } = await submitForm({
      requestUrl: '/quote/unit-number',
      server: getServer(),
      formData: {},
      cookie
    })
    const document = await loadPage({
      requestUrl: '/quote/unit-number',
      server: getServer(),
      cookie: updatedCookie
    })
    await runAxeChecks(document.documentElement)
  })
})
