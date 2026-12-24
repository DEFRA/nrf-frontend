// @vitest-environment jsdom
import { setupTestServer } from '../../../test-utils/setup-test-server.js'
import { loadPage } from '../../../test-utils/load-page.js'
import { runAxeChecks } from '../../../test-utils/axe-helper.js'
import { withValidQuoteSession } from '../../../test-utils/with-valid-quote-session.js'

describe('Not housing page accessibility checks', () => {
  const getServer = setupTestServer()
  let sessionCookie

  beforeEach(
    async () => (sessionCookie = await withValidQuoteSession(getServer()))
  )

  it('should have no HTML accessibility issues', async () => {
    const document = await loadPage({
      requestUrl: '/quote/not-housing',
      server: getServer(),
      cookie: sessionCookie
    })
    await runAxeChecks(document.documentElement)
  })
})
