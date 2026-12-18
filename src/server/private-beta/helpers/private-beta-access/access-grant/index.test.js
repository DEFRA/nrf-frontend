import { ACCESS_TTL_MS } from '../index.js'
import { invitedEmail } from '../../../../../test-utils/fixtures/private-beta.js'
import { createMockGateRequest } from '../../../../../test-utils/create-mock-request.js'
import { MINUTE_MS, fakeDate } from '../../../../../test-utils/fake-date.js'
import { setupTestServer } from '../../../../../test-utils/setup-test-server.js'
import { extendAccess, getAccess, grantAccess, revokeAccess } from './index.js'

describe('private beta access grant', () => {
  const getServer = setupTestServer()
  const cache = () => getServer().app.privateBetaAccessCache

  it('reads back the access that was granted, with the cookie that was set', async () => {
    const request = createMockGateRequest({ cache: cache() })
    const cookie = await grantAccess({ request, email: invitedEmail })

    const access = await getAccess(
      createMockGateRequest({ cookie, cache: cache() })
    )

    expect(access).toEqual({ id: cookie, email: invitedEmail })
  })

  it('sets a different cookie each time, so access that was ended cannot be used again', async () => {
    const request = createMockGateRequest({ cache: cache() })

    const first = await grantAccess({ request, email: invitedEmail })
    const second = await grantAccess({ request, email: invitedEmail })

    expect(second).not.toBe(first)
  })

  it('reads no access from a browser that holds no cookie', async () => {
    expect(
      await getAccess(createMockGateRequest({ cache: cache() }))
    ).toBeNull()
  })

  it.each([
    ['an empty value', ''],
    ['a value that is not an id', 'made-up']
  ])('reads no access from %s in the cookie', async (_title, cookie) => {
    expect(
      await getAccess(createMockGateRequest({ cookie, cache: cache() }))
    ).toBeNull()
  })

  it('reads no access once the access has been revoked', async () => {
    const request = createMockGateRequest({ cache: cache() })
    const id = await grantAccess({ request, email: invitedEmail })

    await revokeAccess({ request, access: { id, email: invitedEmail } })

    expect(
      await getAccess(createMockGateRequest({ cookie: id, cache: cache() }))
    ).toBeNull()
  })

  describe('how long access lasts', () => {
    fakeDate()

    it('is three hours, as a constant that no environment changes', () => {
      expect(ACCESS_TTL_MS).toBe(10800000)
    })

    it('runs out once the access period has passed', async () => {
      const request = createMockGateRequest({ cache: cache() })
      const cookie = await grantAccess({ request, email: invitedEmail })

      vi.setSystemTime(Date.now() + ACCESS_TTL_MS + MINUTE_MS)

      expect(
        await getAccess(createMockGateRequest({ cookie, cache: cache() }))
      ).toBeNull()
    })

    it('is still there just inside the access period', async () => {
      const request = createMockGateRequest({ cache: cache() })
      const cookie = await grantAccess({ request, email: invitedEmail })

      vi.setSystemTime(Date.now() + ACCESS_TTL_MS - MINUTE_MS)

      expect(
        await getAccess(createMockGateRequest({ cookie, cache: cache() }))
      ).not.toBeNull()
    })

    it('starts again when the access is extended', async () => {
      const request = createMockGateRequest({ cache: cache() })
      const cookie = await grantAccess({ request, email: invitedEmail })
      vi.setSystemTime(Date.now() + ACCESS_TTL_MS - MINUTE_MS)

      await extendAccess({
        request,
        access: { id: cookie, email: invitedEmail }
      })

      vi.setSystemTime(Date.now() + ACCESS_TTL_MS - MINUTE_MS)
      expect(
        await getAccess(createMockGateRequest({ cookie, cache: cache() }))
      ).toEqual({ id: cookie, email: invitedEmail })
    })
  })
})
