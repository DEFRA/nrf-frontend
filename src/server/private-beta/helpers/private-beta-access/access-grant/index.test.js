import { config } from '../../../../../config/config.js'
import {
  accessCookieName,
  invitedEmail
} from '../../../../../test-utils/fixtures/private-beta.js'
import { setupTestServer } from '../../../../../test-utils/setup-test-server.js'
import { extendAccess, getAccess, grantAccess, revokeAccess } from './index.js'

const MINUTE_MS = 60 * 1000
const accessTtlMs = config.get('privateBeta.accessTtl')

describe('private beta access grant', () => {
  const getServer = setupTestServer()

  /**
   * @param {string | undefined} [cookie] the access cookie the browser holds
   */
  const createRequest = (cookie) => ({
    state: cookie ? { [accessCookieName]: cookie } : {},
    server: {
      app: { privateBetaAccessCache: getServer().app.privateBetaAccessCache }
    }
  })

  const accessCookieOf = async () =>
    grantAccess({ request: createRequest(undefined), email: invitedEmail })

  it('reads back the access that was granted, with the cookie that was set', async () => {
    const cookie = await accessCookieOf()

    expect(await getAccess(createRequest(cookie))).toEqual({
      id: cookie,
      email: invitedEmail
    })
  })

  it('sets a different cookie each time, so access that was ended cannot be used again', async () => {
    expect(await accessCookieOf()).not.toBe(await accessCookieOf())
  })

  it('reads no access from a browser that holds no cookie', async () => {
    expect(await getAccess(createRequest(undefined))).toBeNull()
  })

  it.each([
    ['an empty value', ''],
    ['a value that is not an id', 'made-up']
  ])('reads no access from %s in the cookie', async (_title, cookie) => {
    expect(await getAccess(createRequest(cookie))).toBeNull()
  })

  it('reads no access once the access has been revoked', async () => {
    const request = createRequest(undefined)
    const id = await grantAccess({ request, email: invitedEmail })

    await revokeAccess({ request, access: { id, email: invitedEmail } })

    expect(await getAccess(createRequest(id))).toBeNull()
  })

  describe('how long access lasts', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] })
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('runs out once the access period has passed', async () => {
      const cookie = await accessCookieOf()

      vi.setSystemTime(Date.now() + accessTtlMs + MINUTE_MS)

      expect(await getAccess(createRequest(cookie))).toBeNull()
    })

    it('is still there just inside the access period', async () => {
      const cookie = await accessCookieOf()

      vi.setSystemTime(Date.now() + accessTtlMs - MINUTE_MS)

      expect(await getAccess(createRequest(cookie))).not.toBeNull()
    })

    it('starts again when the access is extended', async () => {
      const request = createRequest(undefined)
      const cookie = await accessCookieOf()
      vi.setSystemTime(Date.now() + accessTtlMs - MINUTE_MS)

      await extendAccess({
        request,
        access: { id: cookie, email: invitedEmail }
      })

      vi.setSystemTime(Date.now() + accessTtlMs - MINUTE_MS)
      expect(await getAccess(createRequest(cookie))).toEqual({
        id: cookie,
        email: invitedEmail
      })
    })
  })
})
