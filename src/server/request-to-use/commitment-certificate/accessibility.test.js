// @vitest-environment jsdom
import { setupTestServer } from '../../../test-utils/setup-test-server.js'
import { loadPage } from '../../../test-utils/load-page.js'
import { runAxeChecks } from '../../../test-utils/axe-helper.js'
import { setupMswServer } from '../../../test-utils/setup-msw-server.js'
import { mockReadQuote } from '../../../test-utils/mock-get-quote.js'
import { certificateQuote } from '../../../test-utils/fixtures/quote.js'

describe('Commitment certificate page accessibility checks', () => {
  const getServer = setupTestServer()
  const mswServer = setupMswServer()

  it('should have no HTML accessibility issues', async () => {
    mockReadQuote(mswServer, certificateQuote)

    const document = await loadPage({
      requestUrl: `/request-to-use/commitment-certificate/${certificateQuote.reference}`,
      server: getServer()
    })

    await runAxeChecks(document.documentElement)
  })
})
