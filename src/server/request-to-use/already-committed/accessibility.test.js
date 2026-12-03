// @vitest-environment jsdom
import { setupTestServer } from '../../../test-utils/setup-test-server.js'
import { loadPage } from '../../../test-utils/load-page.js'
import { runAxeChecks } from '../../../test-utils/axe-helper.js'
import { withSavedNrlReferenceSession } from '../../../test-utils/with-saved-nrl-reference-session.js'

const pagePath = '/request-to-use/already-committed'

describe('NRL reference has already been used for a previous commitment page accessibility checks', () => {
  const getServer = setupTestServer()

  it('should have no HTML accessibility issues', async () => {
    const document = await loadPage({
      requestUrl: pagePath,
      server: getServer(),
      cookie: await withSavedNrlReferenceSession(getServer())
    })

    await runAxeChecks(document.documentElement)
  })
})
