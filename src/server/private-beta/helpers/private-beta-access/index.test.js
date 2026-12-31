import { getAllByRole, getByRole, queryByRole } from '@testing-library/dom'
import { accessCookieHeadersIn } from '../../../../test-utils/access-cookie.js'
import { enterPrivateBetaEmail } from '../../../../test-utils/enter-private-beta-email.js'
import { cookieBannerLabel } from '../../../../test-utils/fixtures/cookie-banner-label.js'
import { accessGateTestsAddress } from '../../../../test-utils/fixtures/ip-addresses.js'
import {
  cookiesPageHeading,
  errorPageHeading,
  privateBetaAccessPageHeading
} from '../../../../test-utils/fixtures/page-titles.js'
import {
  accessCookieLifetime,
  accessTtlMs,
  invitedEmail
} from '../../../../test-utils/fixtures/private-beta.js'
import { savedQuote } from '../../../../test-utils/fixtures/saved-quote.js'
import { MINUTE_MS, fakeDate } from '../../../../test-utils/fake-date.js'
import { getResponse } from '../../../../test-utils/get-response.js'
import { getResponseAndCookie } from '../../../../test-utils/get-response-and-cookie.js'
import { loadPage } from '../../../../test-utils/load-page.js'
import { mockPrivateBetaUsersCheck } from '../../../../test-utils/mock-private-beta-users-check.js'
import { setupMswServer } from '../../../../test-utils/setup-msw-server.js'
import { setupTestServer } from '../../../../test-utils/setup-test-server.js'
import { submitForm } from '../../../../test-utils/submit-form.js'
import { startQuoteJourney } from '../../../../test-utils/start-quote-journey.js'
import { withPrivateBetaAccessRequired } from '../../../../test-utils/with-private-beta-access-required.js'

const ACCESS_PAGE_PATH = '/private-beta-signup'
const START_PAGE_PATH = '/manage/start-page'
const WHAT_WOULD_YOU_LIKE_TO_DO_PATH = '/manage/what-would-you-like-to-do'
const COOKIES_PATH = '/cookies'
const PLANNING_TYPE_PATH = '/quote/planning-type'
const PLANNING_TYPE = savedQuote.planningType
const QUOTE_JOURNEY = 'quote'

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

  const enterTheEmail = (cookie) =>
    enterPrivateBetaEmail({
      server: getServer(),
      email: invitedEmail,
      cookie,
      clientIp: accessGateTestsAddress
    })

  /**
   * What the cookies page shows a browser that holds the given cookies.
   * @param {string | null} [cookie]
   * @returns {Promise<string>} the page's heading, or an empty string when it has none
   */
  const cookiesHeadingWith = async (cookie) => {
    const document = await loadPage({
      requestUrl: COOKIES_PATH,
      server: getServer(),
      cookie
    })
    return getByRole(document, 'heading', { level: 1 }).textContent.trim()
  }

  it.each([
    [
      'sends a user without access who opens the cookies page to the access page',
      COOKIES_PATH
    ],
    [
      'sends a user without access who opens the accessibility page to the access page',
      '/accessibility'
    ],
    [
      'sends a user without access who opens the about page to the access page',
      '/about'
    ],
    [
      'sends a user without access who opens the start page to the access page',
      START_PAGE_PATH
    ],
    [
      'sends a user without access who opens the analytics page to the access page',
      '/analytics-internal'
    ],
    [
      'refuses a request a page makes for data',
      '/os-names-search?query=Norwich'
    ],
    [
      'asks for an invited email address before the Defra ID sign-in',
      '/request-to-use/enter-address'
    ]
  ])('%s', async (_title, requestUrl) => {
    const { response } = await withPrivateBetaAccessRequired(() =>
      getPage({ requestUrl })
    )

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe(ACCESS_PAGE_PATH)
  })

  it('sends a form submitted without access to the access page with a 303', async () => {
    const { response } = await withPrivateBetaAccessRequired(() =>
      submitForm({
        requestUrl: WHAT_WOULD_YOU_LIKE_TO_DO_PATH,
        server: getServer(),
        formData: { whatWouldYouLikeToDo: QUOTE_JOURNEY }
      })
    )

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(ACCESS_PAGE_PATH)
  })

  it('does not gate the access page', async () => {
    const document = await withPrivateBetaAccessRequired(() =>
      loadPage({ requestUrl: ACCESS_PAGE_PATH, server: getServer() })
    )

    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      privateBetaAccessPageHeading
    )
  })

  it.each([
    ['/health', '{"message":"success"}'],
    ['/version', '{"version":"unknown"}']
  ])('does not gate %s, which answers %s', async (requestUrl, payload) => {
    const response = await withPrivateBetaAccessRequired(() =>
      getResponse({ server: getServer(), requestUrl })
    )

    expect(response.payload).toBe(payload)
  })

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

  it.each([
    ['accepts', 'yes', /accepted analytics cookies/],
    ['rejects', 'no', /rejected analytics cookies/]
  ])(
    'lets a visitor without access who %s analytics cookies through the cookie banner form keep the page the form was on',
    async (_, analytics, message) => {
      inviteTheAddress()
      const pageWithTheChoice = `${WHAT_WOULD_YOU_LIKE_TO_DO_PATH}?cookies_updated=1`

      await withPrivateBetaAccessRequired(async () => {
        const server = getServer()
        const choice = await submitForm({
          requestUrl: COOKIES_PATH,
          server,
          formData: {
            analytics,
            source: 'banner',
            redirectUrl: WHAT_WOULD_YOU_LIKE_TO_DO_PATH
          }
        })

        expect(choice.response.statusCode).toBe(303)
        expect(choice.response.headers.location).toBe(pageWithTheChoice)

        // The page the form sends the browser back to is gated like any other
        const refused = await getPage({
          requestUrl: pageWithTheChoice,
          cookie: choice.cookie
        })
        expect(refused.response.statusCode).toBe(302)
        expect(refused.response.headers.location).toBe(ACCESS_PAGE_PATH)

        const entry = await enterTheEmail(refused.cookie)

        expect(entry.response.statusCode).toBe(303)
        expect(entry.response.headers.location).toBe(pageWithTheChoice)

        const document = await loadPage({
          requestUrl: pageWithTheChoice,
          server,
          cookie: entry.cookie
        })
        expect(
          getByRole(document, 'region', { name: cookieBannerLabel })
        ).toHaveTextContent(message)
        expect(
          queryByRole(document, 'button', { name: 'Accept analytics cookies' })
        ).toBeNull()
      })
    }
  )

  it('returns the user to the page they opened once they enter an invited email address', async () => {
    inviteTheAddress()

    const heading = await withPrivateBetaAccessRequired(async () => {
      const refused = await getPage({ requestUrl: COOKIES_PATH })
      const entry = await enterTheEmail(refused.cookie)
      expect(entry.response.statusCode).toBe(303)
      expect(entry.response.headers.location).toBe(COOKIES_PATH)

      return cookiesHeadingWith(entry.cookie)
    })

    expect(heading).toBe(cookiesPageHeading)
  })

  it('returns the user to the form they submitted without access', async () => {
    inviteTheAddress()

    await withPrivateBetaAccessRequired(async () => {
      const refused = await submitForm({
        requestUrl: WHAT_WOULD_YOU_LIKE_TO_DO_PATH,
        server: getServer(),
        formData: { whatWouldYouLikeToDo: QUOTE_JOURNEY }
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

    const heading = await withPrivateBetaAccessRequired(async () => {
      const { cookie } = await enterTheEmail(undefined)
      return cookiesHeadingWith(cookie)
    })

    expect(heading).toBe(cookiesPageHeading)
    // Once when the address was entered, once for the page the gate let through
    expect(requests).toEqual([{ email: invitedEmail }, { email: invitedEmail }])
  })

  it('sets the access cookie for every path, readable by the server only', async () => {
    inviteTheAddress()

    const { response } = await enterTheEmail(undefined)
    const [accessCookie] = accessCookieHeadersIn(response)

    expect(accessCookie).toContain('HttpOnly')
    expect(accessCookie).toContain('SameSite=Lax')
    expect(accessCookie).toContain('Path=/')
  })

  describe('how long access lasts', () => {
    fakeDate()

    it('restarts the period of access on every request', async () => {
      inviteTheAddress()

      await withPrivateBetaAccessRequired(async () => {
        const { cookie } = await enterTheEmail(undefined)

        vi.setSystemTime(Date.now() + accessTtlMs() - MINUTE_MS)
        expect(await cookiesHeadingWith(cookie)).toBe(cookiesPageHeading)

        vi.setSystemTime(Date.now() + accessTtlMs() - MINUTE_MS)
        expect(await cookiesHeadingWith(cookie)).toBe(cookiesPageHeading)
      })
    })

    it('gives the access cookie another 3 hours on every page', async () => {
      inviteTheAddress()

      await withPrivateBetaAccessRequired(async () => {
        const entry = await enterTheEmail(undefined)
        const page = await getPage({
          requestUrl: COOKIES_PATH,
          cookie: entry.cookie
        })

        const [cookieAtEntry] = accessCookieHeadersIn(entry.response)
        expect(cookieAtEntry).toContain(accessCookieLifetime)
        expect(accessCookieHeadersIn(page.response)).toEqual([cookieAtEntry])
      })
    })

    it('sends a browser to the access page once access has run out', async () => {
      inviteTheAddress()

      await withPrivateBetaAccessRequired(async () => {
        const { cookie } = await enterTheEmail(undefined)
        vi.setSystemTime(Date.now() + accessTtlMs() + MINUTE_MS)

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
        const withAJourney = await startQuoteJourney({
          server,
          cookie: withAccess
        })
        const { cookie: withAnswer } = await submitForm({
          requestUrl: PLANNING_TYPE_PATH,
          server,
          formData: { planningType: PLANNING_TYPE },
          cookie: withAJourney
        })
        vi.setSystemTime(Date.now() + accessTtlMs() + MINUTE_MS)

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
        const radios = getAllByRole(document, 'radio')
        expect(radios.filter((radio) => radio.value === PLANNING_TYPE)).toEqual(
          [expect.toBeChecked()]
        )
        radios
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
      expect(accessCookieHeadersIn(response)).toEqual([
        expect.stringContaining('Max-Age=0')
      ])
    })
  })

  it('shows the error page when the backend cannot be asked', async () => {
    inviteTheAddress()
    const { cookie } = await enterTheEmail(undefined)

    mockPrivateBetaUsersCheck(mswServer, { status: 500 })
    const document = await withPrivateBetaAccessRequired(() =>
      loadPage({ requestUrl: COOKIES_PATH, server: getServer(), cookie })
    )

    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      errorPageHeading
    )
  })
})
