// @vitest-environment jsdom
import { setupTestServer } from '../../test-utils/setup-test-server.js'
import { loadPage } from '../../test-utils/load-page.js'
import { runAxeChecks } from '../../test-utils/axe-helper.js'

describe('Accessibility statement page accessibility checks', () => {
  const getServer = setupTestServer()

  it('should have no HTML accessibility issues', async () => {
    const document = await loadPage({
      requestUrl: '/accessibility',
      server: getServer()
    })
    await runAxeChecks(document.documentElement)
  })
})
