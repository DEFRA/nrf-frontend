// @vitest-environment jsdom
import { setupSignedInTestServer } from '../../../test-utils/setup-signed-in-test-server.js'
import { seedRequestToUseSessionWith } from '../../../test-utils/setup-seeded-request-to-use-server.js'
import { withCompleteQuoteSession } from '../../../test-utils/with-complete-quote-session.js'
import { loadPage } from '../../../test-utils/load-page.js'
import { submitForm } from '../../../test-utils/submit-form.js'
import { runAxeChecks } from '../../../test-utils/axe-helper.js'
import { otherEmailEmployeeClaims } from '../../../test-utils/fixtures/defra-id-org-claims.js'
import { acceptedRequest } from '../../../test-utils/fixtures/check-your-answers-sessions.js'

const pagePath = '/request-to-use/check-email'

describe('You have updated your email address page accessibility checks', () => {
  const { getServer, signIn } = setupSignedInTestServer()
  let seededSession = null

  beforeAll(() => {
    seedRequestToUseSessionWith(getServer(), () => seededSession)
  })

  afterEach(() => {
    seededSession = null
  })

  it('should have no HTML accessibility issues after an invalid form submission', async () => {
    // The page is for an account whose email address differs from the quote's
    seededSession = acceptedRequest
    const { cookie } = await signIn({
      claims: otherEmailEmployeeClaims,
      cookie: await withCompleteQuoteSession(getServer())
    })
    const { cookie: errored } = await submitForm({
      requestUrl: pagePath,
      server: getServer(),
      formData: {},
      cookie
    })

    const document = await loadPage({
      requestUrl: pagePath,
      server: getServer(),
      cookie: errored
    })

    await runAxeChecks(document.documentElement)
  })
})
