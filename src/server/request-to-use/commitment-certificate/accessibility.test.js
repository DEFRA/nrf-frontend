// @vitest-environment jsdom
import { setupSignedInTestServer } from '../../../test-utils/setup-signed-in-test-server.js'
import { loadPage } from '../../../test-utils/load-page.js'
import { runAxeChecks } from '../../../test-utils/axe-helper.js'
import { mockReadQuote } from '../../../test-utils/mock-get-quote.js'
import { certificateQuote } from '../../../test-utils/fixtures/quote.js'

describe('Commitment certificate page accessibility checks', () => {
  const { getServer, signIn, mswServer } = setupSignedInTestServer()

  it('should have no HTML accessibility issues', async () => {
    const { cookie } = await signIn()
    mockReadQuote(mswServer, certificateQuote)

    const document = await loadPage({
      requestUrl: `/request-to-use/commitment-certificate/${certificateQuote.reference}`,
      server: getServer(),
      cookie
    })

    await runAxeChecks(document.documentElement)
  })
})
