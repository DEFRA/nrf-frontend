import {
  accessTtlMs,
  accessCookieName,
  invitedEmail,
  uninvitedEmail
} from '../../../../test-utils/fixtures/private-beta.js'
import { createMockGateRequest } from '../../../../test-utils/create-mock-request.js'
import { createMockRedirectToolkit } from '../../../../test-utils/create-mock-redirect-toolkit.js'
import { MINUTE_MS, fakeDate } from '../../../../test-utils/fake-date.js'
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

describe('checkPrivateBetaAccess', () => {
  const getServer = setupTestServer()
  const mswServer = setupMswServer()
  const cache = () => getServer().app.privateBetaAccessCache

  fakeDate()

  it('lets every request through while access is not required', async () => {
    const requests = mockPrivateBetaUsersCheck(mswServer)
    const h = createMockRedirectToolkit()

    const continued = await checkPrivateBetaAccess(
      createMockGateRequest({ cache: cache() }),
      h
    )

    expect(continued).toBe(h.continue)
    expect(requests).toHaveLength(0)
  })

  it('lets a skipped path through, even when access is required', async () => {
    const h = createMockRedirectToolkit()

    await withPrivateBetaAccessRequired(async () => {
      const continued = await checkPrivateBetaAccess(
        createMockGateRequest({ path: '/health', cache: cache() }),
        h
      )

      expect(continued).toBe(h.continue)
    })
  })

  it('sends a browser that holds no access to the access page without asking the backend', async () => {
    const requests = mockPrivateBetaUsersCheck(mswServer)
    const h = createMockRedirectToolkit()

    await withPrivateBetaAccessRequired(async () => {
      await checkPrivateBetaAccess(createMockGateRequest({ cache: cache() }), h)
    })

    expect(h.redirect).toHaveBeenCalledWith(ACCESS_PAGE_PATH)
    expect(h.response.takeover).toHaveBeenCalledTimes(1)
    expect(requests).toHaveLength(0)
  })

  it('asks the backend about the invited email address and restarts the access and its cookie', async () => {
    const requests = mockPrivateBetaUsersCheck(mswServer, {
      invitedEmails: [invitedEmail]
    })
    const h = createMockRedirectToolkit()

    await withPrivateBetaAccessRequired(async () => {
      const cookie = await grantAccess({
        request: createMockGateRequest({ cache: cache() }),
        email: invitedEmail
      })
      vi.setSystemTime(Date.now() + accessTtlMs() - MINUTE_MS)

      const continued = await checkPrivateBetaAccess(
        createMockGateRequest({ cookie, cache: cache() }),
        h
      )
      expect(continued).toBe(h.continue)
      expect(h.state).toHaveBeenCalledExactlyOnceWith(accessCookieName, cookie)

      // Nearly two periods after the grant, but one period less a minute
      // since the request that restarted the access
      vi.setSystemTime(Date.now() + accessTtlMs() - MINUTE_MS)
      expect(await cache().get(cookie)).toEqual({ email: invitedEmail })
    })

    expect(requests).toEqual([{ email: invitedEmail }])
  })

  it('withdraws the access and logs the withdrawal with no part of the address, when the address is no longer invited', async () => {
    const requests = mockPrivateBetaUsersCheck(mswServer, {
      invitedEmails: [uninvitedEmail]
    })
    const h = createMockRedirectToolkit()

    await withPrivateBetaAccessRequired(async () => {
      const cookie = await grantAccess({
        request: createMockGateRequest({ cache: cache() }),
        email: invitedEmail
      })

      await checkPrivateBetaAccess(
        createMockGateRequest({ cookie, cache: cache() }),
        h
      )

      expect(await cache().get(cookie)).toBeNull()
    })

    expect(requests).toEqual([{ email: invitedEmail }])
    expect(h.redirect).toHaveBeenCalledWith(ACCESS_PAGE_PATH)
    expect(h.response.unstate).toHaveBeenCalledWith(accessCookieName)
    expect(mockLogger.warn).toHaveBeenCalledExactlyOnceWith(
      { event: { action: 'private-beta-access-withdrawn' } },
      'Private beta access withdrawn'
    )
  })

  it.each([
    [
      'GET /os-base-map/tile/15/10706/16499.pbf',
      'but not its cookie, as a browser may cache it',
      0
    ],
    ['GET /os-names-search', 'and its cookie', 1],
    ['POST /quote/draw-boundary/check', 'and its cookie', 1]
  ])(
    'lets %s through without asking the backend, and restarts the access %s',
    async (target, _cookieOutcome, cookiesSet) => {
      const [method, path] = target.split(' ')
      const requests = mockPrivateBetaUsersCheck(mswServer)
      const h = createMockRedirectToolkit()

      await withPrivateBetaAccessRequired(async () => {
        const cookie = await grantAccess({
          request: createMockGateRequest({ cache: cache() }),
          email: invitedEmail
        })
        vi.setSystemTime(Date.now() + accessTtlMs() - MINUTE_MS)

        const continued = await checkPrivateBetaAccess(
          createMockGateRequest({
            method: method.toLowerCase(),
            path,
            cookie,
            cache: cache(),
            hasPage: false
          }),
          h
        )
        expect(continued).toBe(h.continue)

        // One period less a minute since the request that restarted the access
        vi.setSystemTime(Date.now() + accessTtlMs() - MINUTE_MS)
        expect(await cache().get(cookie)).toEqual({ email: invitedEmail })
      })

      expect(requests).toHaveLength(0)
      expect(h.redirect).not.toHaveBeenCalled()
      expect(h.state).toHaveBeenCalledTimes(cookiesSet)
    }
  )

  it('fails the request, and keeps the access, when the backend cannot be asked', async () => {
    mockPrivateBetaUsersCheck(mswServer, { status: 500 })
    const h = createMockRedirectToolkit()

    await withPrivateBetaAccessRequired(async () => {
      const cookie = await grantAccess({
        request: createMockGateRequest({ cache: cache() }),
        email: invitedEmail
      })

      await expect(
        checkPrivateBetaAccess(
          createMockGateRequest({ cookie, cache: cache() }),
          h
        )
      ).rejects.toThrow()

      expect(h.redirect).not.toHaveBeenCalled()
      expect(await cache().get(cookie)).toEqual({ email: invitedEmail })
    })
  })
})
