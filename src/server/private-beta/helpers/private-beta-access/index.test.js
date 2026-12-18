import { getAllByRole, getByRole } from '@testing-library/dom'
import { config } from '../../../../config/config.js'
import {
  accessCookieName,
  invitedEmail
} from '../../../../test-utils/fixtures/private-beta.js'
import { enterPrivateBetaEmail } from '../../../../test-utils/enter-private-beta-email.js'
import { savedQuote } from '../../../../test-utils/fixtures/saved-quote.js'
import { getResponseAndCookie } from '../../../../test-utils/get-response-and-cookie.js'
import { loadPage } from '../../../../test-utils/load-page.js'
import { mockPrivateBetaUsersCheck } from '../../../../test-utils/mock-private-beta-users-check.js'
import { setupMswServer } from '../../../../test-utils/setup-msw-server.js'
import { setupTestServer } from '../../../../test-utils/setup-test-server.js'
import { submitForm } from '../../../../test-utils/submit-form.js'
import { withPrivateBetaAccessRequired } from '../../../../test-utils/with-private-beta-access-required.js'

const ACCESS_PAGE_PATH = '/private-beta-signup'
const START_PAGE_PATH = '/manage/start-page'
const WHAT_WOULD_YOU_LIKE_TO_DO_PATH = '/manage/what-would-you-like-to-do'
const COOKIES_PATH = '/cookies'
const COOKIES_HEADING = 'Cookies on Nature restoration levy'
const PLANNING_TYPE_PATH = '/quote/planning-type'
const PLANNING_TYPE = savedQuote.planningType
const MINUTE_MS = 60 * 1000
const accessTtlMs = config.get('privateBeta.accessTtl')

describe('Private beta access gate', () => {
  const getServer = setupTestServer()
  const mswServer = setupMswServer()

  /**
   * A GET for a page, with the browser's cookies after it.
   * @param {{ requestUrl: string, cookie?: string | null }} params
   * @returns {Promise<import('../../../../test-utils/get-response-and-cookie.js').ResponseWithCookie>}
   */
  const getPage = ({ requestUrl, cookie }) =>
    getResponseAndCookie({ server: getServer(), requestUrl, cookie })

  const inviteTheAddress = () =>
    mockPrivateBetaUsersCheck(mswServer, { invitedEmails: [invitedEmail] })

  /**
   * @param {import('@hapi/hapi').ServerInjectResponse} response
   * @returns {string | undefined} the Set-Cookie header of the access cookie, when the response sets it
   */
  const accessCookieIn = (response) =>
    response.headers['set-cookie']?.find((header) =>
      header.startsWith(`${accessCookieName}=`)
    )

  const enterTheEmail = (cookie) =>
    enterPrivateBetaEmail({ server: getServer(), email: invitedEmail, cookie })

  it.each([
    '/cookies',
    '/accessibility',
    '/about',
    '/manage/start-page',
    '/analytics-internal'
  ])(
    'sends a user without access who opens %s to the access page',
    async (path) => {
      const { response } = await withPrivateBetaAccessRequired(() =>
        getPage({ requestUrl: path })
      )

      expect(response.statusCode).toBe(302)
      expect(response.headers.location).toBe(ACCESS_PAGE_PATH)
    }
  )

  it('sends a form submitted without access to the access page with a 303', async () => {
    const { response } = await withPrivateBetaAccessRequired(() =>
      submitForm({
        requestUrl: WHAT_WOULD_YOU_LIKE_TO_DO_PATH,
        server: getServer(),
        formData: { whatWouldYouLikeToDo: 'quote' }
      })
    )

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(ACCESS_PAGE_PATH)
  })

  it('refuses a request a page makes for data', async () => {
    const { response } = await withPrivateBetaAccessRequired(() =>
      getPage({ requestUrl: '/os-names-search?query=Norwich' })
    )

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe(ACCESS_PAGE_PATH)
  })

  it.each(['/private-beta-signup', '/health', '/version'])(
    'does not gate %s',
    async (path) => {
      const { response } = await withPrivateBetaAccessRequired(() =>
        getPage({ requestUrl: path })
      )

      expect(response.statusCode).toBe(200)
    }
  )

  it('lets the sign-out endpoint answer without access', async () => {
    const { response } = await withPrivateBetaAccessRequired(() =>
      submitForm({
        requestUrl: '/auth/sign-out',
        server: getServer(),
        formData: {}
      })
    )

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(START_PAGE_PATH)
  })

  it('asks for an invited email address before the Defra ID sign-in', async () => {
    const { response } = await withPrivateBetaAccessRequired(() =>
      getPage({ requestUrl: '/request-to-use/enter-address' })
    )

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe(ACCESS_PAGE_PATH)
  })

  it('returns the user to the page they opened once they enter an invited email address', async () => {
    inviteTheAddress()

    const { cookie, document } = await withPrivateBetaAccessRequired(
      async () => {
        const refused = await getPage({ requestUrl: COOKIES_PATH })
        const entry = await enterTheEmail(refused.cookie)
        expect(entry.response.statusCode).toBe(303)
        expect(entry.response.headers.location).toBe(COOKIES_PATH)

        const document = await loadPage({
          requestUrl: COOKIES_PATH,
          server: getServer(),
          cookie: entry.cookie
        })
        return { cookie: entry.cookie, document }
      }
    )

    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      COOKIES_HEADING
    )
    expect(cookie).toContain(accessCookieName)
  })

  it('returns the user to the form they submitted without access', async () => {
    inviteTheAddress()

    await withPrivateBetaAccessRequired(async () => {
      const refused = await submitForm({
        requestUrl: WHAT_WOULD_YOU_LIKE_TO_DO_PATH,
        server: getServer(),
        formData: { whatWouldYouLikeToDo: 'quote' }
      })
      const entry = await enterTheEmail(refused.cookie)

      expect(entry.response.statusCode).toBe(303)
      expect(entry.response.headers.location).toBe(
        WHAT_WOULD_YOU_LIKE_TO_DO_PATH
      )
    })
  })

  it('keeps the page the user asked for when a request a page makes for data is refused too', async () => {
    inviteTheAddress()

    await withPrivateBetaAccessRequired(async () => {
      const refused = await getPage({ requestUrl: COOKIES_PATH })
      const data = await getPage({
        requestUrl: '/os-names-search?query=Norwich',
        cookie: refused.cookie
      })
      expect(data.response.statusCode).toBe(302)

      const entry = await enterTheEmail(data.cookie)

      expect(entry.response.headers.location).toBe(COOKIES_PATH)
    })
  })

  it('lets a browser with access through, asking the backend for its email address', async () => {
    const requests = inviteTheAddress()

    await withPrivateBetaAccessRequired(async () => {
      const { cookie } = await enterTheEmail(undefined)
      const { response } = await getPage({ requestUrl: COOKIES_PATH, cookie })

      expect(response.statusCode).toBe(200)
    })

    // Once when the address was entered, once for the page the gate let through
    expect(requests).toEqual([{ email: invitedEmail }, { email: invitedEmail }])
  })

  it('sets the access cookie for every path, readable by the server only', async () => {
    inviteTheAddress()

    const { response } = await enterTheEmail(undefined)

    expect(accessCookieIn(response)).toContain('HttpOnly')
    expect(accessCookieIn(response)).toContain('SameSite=Lax')
    expect(accessCookieIn(response)).toContain('Path=/')
  })

  describe('how long access lasts', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] })
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('restarts the period of access on every request', async () => {
      inviteTheAddress()

      await withPrivateBetaAccessRequired(async () => {
        const { cookie } = await enterTheEmail(undefined)
        vi.setSystemTime(Date.now() + accessTtlMs - MINUTE_MS)

        const first = await getPage({ requestUrl: COOKIES_PATH, cookie })
        expect(first.response.statusCode).toBe(200)

        vi.setSystemTime(Date.now() + accessTtlMs - MINUTE_MS)

        const second = await getPage({ requestUrl: COOKIES_PATH, cookie })
        expect(second.response.statusCode).toBe(200)
      })
    })

    it('sends a browser to the access page once access has run out', async () => {
      inviteTheAddress()

      await withPrivateBetaAccessRequired(async () => {
        const { cookie } = await enterTheEmail(undefined)
        vi.setSystemTime(Date.now() + accessTtlMs + MINUTE_MS)

        const { response } = await getPage({ requestUrl: COOKIES_PATH, cookie })

        expect(response.statusCode).toBe(302)
        expect(response.headers.location).toBe(ACCESS_PAGE_PATH)
      })
    })

    it('returns the user to their page with the answers they gave once they enter the email address again', async () => {
      inviteTheAddress()

      await withPrivateBetaAccessRequired(async () => {
        const server = getServer()
        const { cookie: withAccess } = await enterTheEmail(undefined)
        const started = await submitForm({
          requestUrl: START_PAGE_PATH,
          server,
          formData: {},
          cookie: withAccess
        })
        const journey = await submitForm({
          requestUrl: WHAT_WOULD_YOU_LIKE_TO_DO_PATH,
          server,
          formData: { whatWouldYouLikeToDo: 'quote' },
          cookie: started.cookie
        })
        const { cookie: withAnswer } = await submitForm({
          requestUrl: PLANNING_TYPE_PATH,
          server,
          formData: { planningType: PLANNING_TYPE },
          cookie: journey.cookie
        })
        vi.setSystemTime(Date.now() + accessTtlMs + MINUTE_MS)

        const refused = await getPage({
          requestUrl: PLANNING_TYPE_PATH,
          cookie: withAnswer
        })
        expect(refused.response.statusCode).toBe(302)
        expect(refused.response.headers.location).toBe(ACCESS_PAGE_PATH)

        const entry = await enterTheEmail(refused.cookie)
        expect(entry.response.headers.location).toBe(PLANNING_TYPE_PATH)

        const document = await loadPage({
          requestUrl: PLANNING_TYPE_PATH,
          server,
          cookie: entry.cookie
        })
        const [savedAnswer] = getAllByRole(document, 'radio').filter(
          (radio) => radio.value === PLANNING_TYPE
        )
        expect(savedAnswer).toBeChecked()
        getAllByRole(document, 'radio')
          .filter((radio) => radio.value !== PLANNING_TYPE)
          .forEach((radio) => expect(radio).not.toBeChecked())
      })
    })
  })

  it('sends a removed user to the access page on their next request, and ends their access', async () => {
    inviteTheAddress()

    await withPrivateBetaAccessRequired(async () => {
      const { cookie } = await enterTheEmail(undefined)

      mockPrivateBetaUsersCheck(mswServer, { invitedEmails: [] })
      const { response } = await getPage({ requestUrl: COOKIES_PATH, cookie })

      expect(response.statusCode).toBe(302)
      expect(response.headers.location).toBe(ACCESS_PAGE_PATH)
      expect(accessCookieIn(response)).toContain('Max-Age=0')
    })
  })

  it('shows the error page when the backend cannot be asked', async () => {
    inviteTheAddress()
    const { cookie } = await enterTheEmail(undefined)

    mockPrivateBetaUsersCheck(mswServer, { status: 500 })
    const { response } = await withPrivateBetaAccessRequired(() =>
      getPage({ requestUrl: COOKIES_PATH, cookie })
    )

    expect(response.statusCode).toBe(500)
  })
})
