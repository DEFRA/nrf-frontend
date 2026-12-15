// @vitest-environment jsdom
import { setupTestServer } from '../../../test-utils/setup-test-server.js'
import { loadPage } from '../../../test-utils/load-page.js'
import { submitForm } from '../../../test-utils/submit-form.js'
import { runAxeChecks } from '../../../test-utils/axe-helper.js'

const pagePath = '/private-beta-signup'

describe('Private beta access page accessibility checks', () => {
  const getServer = setupTestServer()

  it('should have no HTML accessibility issues after an invalid form submission', async () => {
    const { cookie } = await submitForm({
      requestUrl: pagePath,
      server: getServer(),
      formData: { email: '' }
    })
    const document = await loadPage({
      requestUrl: pagePath,
      server: getServer(),
      cookie
    })
    await runAxeChecks(document.documentElement)
  })
})
