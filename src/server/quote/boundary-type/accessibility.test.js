// @vitest-environment jsdom
import { setupTestServer } from '../../../test-utils/setup-test-server.js'
import { loadPage } from '../../../test-utils/load-page.js'
import { submitForm } from '../../../test-utils/submit-form.js'
import { runAxeChecks } from '../../../test-utils/axe-helper.js'

describe('Boundary type page accessibility checks', () => {
  const getServer = setupTestServer()

  it('should have no HTML accessibility issues after an invalid form submission', async () => {
    const { cookie } = await submitForm({
      requestUrl: '/quote/boundary-type',
      server: getServer(),
      formData: {}
    })
    const document = await loadPage({
      requestUrl: '/quote/boundary-type',
      server: getServer(),
      cookie
    })
    await runAxeChecks(document.documentElement)
  })
})
