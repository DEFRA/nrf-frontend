// @vitest-environment jsdom
import { setupSeededRequestToUseServer } from '../../../test-utils/setup-seeded-request-to-use-server.js'
import { withCompleteQuoteSession } from '../../../test-utils/with-complete-quote-session.js'
import { loadPage } from '../../../test-utils/load-page.js'
import { submitForm } from '../../../test-utils/submit-form.js'
import { runAxeChecks } from '../../../test-utils/axe-helper.js'
import { enterOriginalReferencePageHeading } from '../../../test-utils/fixtures/page-titles.js'

describe(`${enterOriginalReferencePageHeading} page accessibility checks`, () => {
  const getServer = setupSeededRequestToUseServer()

  it('should have no HTML accessibility issues after an invalid form submission', async () => {
    const { cookie } = await submitForm({
      requestUrl: '/request-to-use/original-reference',
      server: getServer(),
      formData: {},
      cookie: await withCompleteQuoteSession(getServer())
    })
    const document = await loadPage({
      requestUrl: '/request-to-use/original-reference',
      server: getServer(),
      cookie
    })
    await runAxeChecks(document.documentElement)
  })
})
