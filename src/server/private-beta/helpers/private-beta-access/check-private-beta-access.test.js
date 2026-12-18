import { config } from '../../../../config/config.js'
import {
  accessCookieName,
  invitedEmail,
  maskedInvitedEmail,
  uninvitedEmail
} from '../../../../test-utils/fixtures/private-beta.js'
import { createMockRedirectToolkit } from '../../../../test-utils/create-mock-redirect-toolkit.js'
import { createMockYar } from '../../../../test-utils/create-mock-yar.js'
import { mockLogger } from '../../../../test-utils/mock-logger.js'
import { mockPrivateBetaUsersCheck } from '../../../../test-utils/mock-private-beta-users-check.js'
import { setupMswServer } from '../../../../test-utils/setup-msw-server.js'
import { setupTestServer } from '../../../../test-utils/setup-test-server.js'
import { withPrivateBetaAccessRequired } from '../../../../test-utils/with-private-beta-access-required.js'
import { grantAccess } from './access-grant/index.js'
import { checkPrivateBetaAccess } from './check-private-beta-access.js'

vi.mock(import('../../../common/helpers/logging/logger.js'), async () =>
  (await import('../../../../test-utils/mock-logger.js')).mockLoggerModule()
)

const ACCESS_PAGE_PATH = '/private-beta-signup'
const COOKIES_PATH = '/cookies'
const MINUTE_MS = 60 * 1000
const accessTtlMs = config.get('privateBeta.accessTtl')

describe('checkPrivateBetaAccess', () => {
  const getServer = setupTestServer()
  const mswServer = setupMswServer()

  /**
   * @param {{ path?: string, cookie?: string }} [options] cookie: the access cookie the browser holds
   */
  const createRequest = ({ path = COOKIES_PATH, cookie } = {}) => ({
    method: 'get',
    path,
    url: { search: '' },
    yar: createMockYar(),
    state: cookie ? { [accessCookieName]: cookie } : {},
    server: {
      match: () => ({}),
      app: { privateBetaAccessCache: getServer().app.privateBetaAccessCache }
    }
  })

  it('lets every request through while access is not required', async () => {
    const requests = mockPrivateBetaUsersCheck(mswServer)
    const h = createMockRedirectToolkit()

    expect(await checkPrivateBetaAccess(createRequest(), h)).toBe(h.continue)
    expect(requests).toHaveLength(0)
  })

  it('lets a skipped path through, even when access is required', async () => {
    const h = createMockRedirectToolkit()

    await withPrivateBetaAccessRequired(async () => {
      expect(
        await checkPrivateBetaAccess(createRequest({ path: '/health' }), h)
      ).toBe(h.continue)
    })
  })

  it('sends a browser that holds no access to the access page without asking the backend', async () => {
    const requests = mockPrivateBetaUsersCheck(mswServer)
    const h = createMockRedirectToolkit()

    await withPrivateBetaAccessRequired(async () => {
      await checkPrivateBetaAccess(createRequest(), h)
    })

    expect(h.redirect).toHaveBeenCalledWith(ACCESS_PAGE_PATH)
    expect(h.response.takeover).toHaveBeenCalledTimes(1)
    expect(requests).toHaveLength(0)
  })

  it('asks the backend about the invited email address and restarts the access', async () => {
    const requests = mockPrivateBetaUsersCheck(mswServer, {
      invitedEmails: [invitedEmail]
    })
    const h = createMockRedirectToolkit()
    vi.useFakeTimers({ toFake: ['Date'] })

    try {
      await withPrivateBetaAccessRequired(async () => {
        const request = createRequest()
        const cookie = await grantAccess({ request, email: invitedEmail })
        vi.setSystemTime(Date.now() + accessTtlMs - MINUTE_MS)

        expect(
          await checkPrivateBetaAccess(
            { ...request, state: { [accessCookieName]: cookie } },
            h
          )
        ).toBe(h.continue)

        vi.setSystemTime(Date.now() + accessTtlMs - MINUTE_MS)
        expect(
          await getServer().app.privateBetaAccessCache.get(cookie)
        ).toEqual({ email: invitedEmail })
      })
    } finally {
      vi.useRealTimers()
    }

    expect(requests).toEqual([{ email: invitedEmail }])
  })

  it('withdraws the access, and logs the address masked, when the address is no longer invited', async () => {
    const requests = mockPrivateBetaUsersCheck(mswServer, {
      invitedEmails: [uninvitedEmail]
    })
    const h = createMockRedirectToolkit()

    await withPrivateBetaAccessRequired(async () => {
      const request = createRequest()
      const cookie = await grantAccess({ request, email: invitedEmail })

      await checkPrivateBetaAccess(
        { ...request, state: { [accessCookieName]: cookie } },
        h
      )

      expect(
        await getServer().app.privateBetaAccessCache.get(cookie)
      ).toBeNull()
    })

    expect(requests).toEqual([{ email: invitedEmail }])
    expect(h.redirect).toHaveBeenCalledWith(ACCESS_PAGE_PATH)
    expect(h.response.unstate).toHaveBeenCalledWith(accessCookieName)
    expect(mockLogger.warn).toHaveBeenCalledExactlyOnceWith(
      { event: { action: 'private-beta-access-withdrawn' } },
      `Private beta access withdrawn for ${maskedInvitedEmail}`
    )
  })

  it('fails the request, and keeps the access, when the backend cannot be asked', async () => {
    mockPrivateBetaUsersCheck(mswServer, { status: 500 })
    const h = createMockRedirectToolkit()

    await withPrivateBetaAccessRequired(async () => {
      const request = createRequest()
      const cookie = await grantAccess({ request, email: invitedEmail })

      await expect(
        checkPrivateBetaAccess(
          { ...request, state: { [accessCookieName]: cookie } },
          h
        )
      ).rejects.toThrow()

      expect(h.redirect).not.toHaveBeenCalled()
      expect(await getServer().app.privateBetaAccessCache.get(cookie)).toEqual({
        email: invitedEmail
      })
    })
  })
})
