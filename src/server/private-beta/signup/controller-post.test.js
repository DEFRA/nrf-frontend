import { getByRole } from '@testing-library/dom'
import { beforeEach } from 'vitest'
import { accessCookieHeadersIn } from '../../../test-utils/access-cookie.js'
import { clearPrivateBetaRateLimit } from '../../../test-utils/clear-private-beta-rate-limit.js'
import { enterPrivateBetaEmail } from '../../../test-utils/enter-private-beta-email.js'
import { accessPageSubmitTestsAddress } from '../../../test-utils/fixtures/ip-addresses.js'
import { errorPageHeading } from '../../../test-utils/fixtures/page-titles.js'
import {
  invitedEmail,
  maskedUninvitedEmail,
  uninvitedEmail
} from '../../../test-utils/fixtures/private-beta.js'
import { getResponseAndCookie } from '../../../test-utils/get-response-and-cookie.js'
import { mockLogger } from '../../../test-utils/mock-logger.js'
import { mockPrivateBetaUsersCheck } from '../../../test-utils/mock-private-beta-users-check.js'
import { setupMswServer } from '../../../test-utils/setup-msw-server.js'
import { setupTestServer } from '../../../test-utils/setup-test-server.js'
import { withPrivateBetaAccessRequired } from '../../../test-utils/with-private-beta-access-required.js'

vi.mock(import('../../common/helpers/logging/logger.js'), async () =>
  (await import('../../../test-utils/mock-logger.js')).mockLoggerModule()
)

const START_PAGE_PATH = '/manage/start-page'
const COOKIES_PATH = '/cookies'

describe('Private beta access page submit', () => {
  const getServer = setupTestServer()
  const mswServer = setupMswServer()

  // Three of these tests have an attempt counted against the address, so each
  // starts with nothing counted
  beforeEach(async () => {
    await clearPrivateBetaRateLimit({
      server: getServer(),
      addresses: [accessPageSubmitTestsAddress]
    })
  })

  it('asks the backend whether the address is invited, with the address in the request body', async () => {
    const requests = mockPrivateBetaUsersCheck(mswServer, {
      invitedEmails: [invitedEmail]
    })

    const { response } = await enterPrivateBetaEmail({
      server: getServer(),
      email: invitedEmail,
      clientIp: accessPageSubmitTestsAddress
    })

    expect(requests).toEqual([{ email: invitedEmail }])
    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(START_PAGE_PATH)
  })

  it('gives the browser access in a cookie', async () => {
    mockPrivateBetaUsersCheck(mswServer, { invitedEmails: [invitedEmail] })

    const { response } = await enterPrivateBetaEmail({
      server: getServer(),
      email: invitedEmail,
      clientIp: accessPageSubmitTestsAddress
    })

    expect(accessCookieHeadersIn(response)).toHaveLength(1)
  })

  it('gives no access when the address is not invited', async () => {
    mockPrivateBetaUsersCheck(mswServer)

    const { response } = await enterPrivateBetaEmail({
      server: getServer(),
      email: uninvitedEmail,
      clientIp: accessPageSubmitTestsAddress
    })

    expect(accessCookieHeadersIn(response)).toHaveLength(0)
  })

  it('logs the refused address masked', async () => {
    mockPrivateBetaUsersCheck(mswServer)

    await enterPrivateBetaEmail({
      server: getServer(),
      email: uninvitedEmail,
      clientIp: accessPageSubmitTestsAddress
    })

    expect(mockLogger.warn).toHaveBeenCalledExactlyOnceWith(
      { event: { action: 'private-beta-access-refused' } },
      `Private beta access refused for ${maskedUninvitedEmail}`
    )
    expect(JSON.stringify(mockLogger.warn.mock.calls)).not.toContain(
      uninvitedEmail
    )
  })

  it('shows the error page, and gives no access, when the backend cannot be asked', async () => {
    mockPrivateBetaUsersCheck(mswServer, { status: 500 })

    const { response, document } = await enterPrivateBetaEmail({
      server: getServer(),
      email: invitedEmail,
      clientIp: accessPageSubmitTestsAddress
    })

    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      errorPageHeading
    )
    expect(accessCookieHeadersIn(response)).toHaveLength(0)
  })

  it('sends the user to the page that was remembered for them', async () => {
    mockPrivateBetaUsersCheck(mswServer, { invitedEmails: [invitedEmail] })

    await withPrivateBetaAccessRequired(async () => {
      const refused = await getResponseAndCookie({
        server: getServer(),
        requestUrl: COOKIES_PATH
      })
      const { response } = await enterPrivateBetaEmail({
        server: getServer(),
        email: invitedEmail,
        cookie: refused.cookie,
        clientIp: accessPageSubmitTestsAddress
      })

      expect(response.statusCode).toBe(303)
      expect(response.headers.location).toBe(COOKIES_PATH)
    })
  })
})
