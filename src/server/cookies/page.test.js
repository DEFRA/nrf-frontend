import { within } from '@testing-library/dom'
import { setupTestServer } from '../../test-utils/setup-test-server.js'
import { submitForm } from '../../test-utils/submit-form.js'
import { loadPage } from '../../test-utils/load-page.js'
import { COOKIE_ROUTE } from './helpers/constants.js'
import { unsafeRedirectUrls } from '../../test-utils/fixtures/unsafe-redirect-urls.js'
import { config } from '../../config/config.js'
import { testGtmContainerId } from '../../test-utils/fixtures/test-gtm-container-id.js'
import { acceptAnalyticsCookies } from '../../test-utils/accept-analytics-cookies.js'
import { cookieHeadersIn } from '../../test-utils/cookie-headers.js'
import { enterPrivateBetaEmail } from '../../test-utils/enter-private-beta-email.js'
import { cookiesPageTestsAddress } from '../../test-utils/fixtures/ip-addresses.js'
import { invitedEmail } from '../../test-utils/fixtures/private-beta.js'
import { getResponse } from '../../test-utils/get-response.js'
import { mockPrivateBetaUsersCheck } from '../../test-utils/mock-private-beta-users-check.js'
import { setupMswServer } from '../../test-utils/setup-msw-server.js'
import { withCsrfCheck } from '../../test-utils/with-csrf-check.js'

/**
 * The rows of one of the page's cookie tables, without its header row.
 * @param {{ server: import('@hapi/hapi').Server, tableName: string }} params tableName: the table's caption
 * @returns {Promise<string[][]>} the name, purpose and expiry on each row
 */
const loadCookieRows = async ({ server, tableName }) => {
  const document = await loadPage({ requestUrl: COOKIE_ROUTE, server })
  const table = within(document.body).getByRole('table', { name: tableName })
  const [, ...rows] = within(table).getAllByRole('row')
  return rows.map((row) =>
    within(row)
      .getAllByRole('cell')
      .map((cell) => cell.textContent.trim())
  )
}

describe('Cookie form validation', () => {
  const getServer = setupTestServer()

  it('shows an error when submitted without selecting a radio button', async () => {
    const { response, cookie } = await submitForm({
      requestUrl: COOKIE_ROUTE,
      server: getServer(),
      formData: { source: 'page' }
    })

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(COOKIE_ROUTE)

    const document = await loadPage({
      requestUrl: COOKIE_ROUTE,
      server: getServer(),
      cookie
    })
    const { getByText } = within(document.documentElement)
    expect(getByText('There is a problem')).toBeTruthy()
  })
})

describe('Cookie form persistence', () => {
  const getServer = setupTestServer()

  it.each([
    { analytics: 'yes', label: 'Yes' },
    { analytics: 'no', label: 'No' }
  ])(
    'persists "$analytics" choice when page is reloaded',
    async ({ analytics, label }) => {
      const { cookie } = await submitForm({
        requestUrl: COOKIE_ROUTE,
        server: getServer(),
        formData: { analytics, source: 'page' }
      })

      const document = await loadPage({
        requestUrl: COOKIE_ROUTE,
        server: getServer(),
        cookie
      })

      const { getByRole } = within(document.documentElement)
      const radio = getByRole('radio', { name: label })
      expect(radio.checked).toBe(true)
    }
  )
})

describe('Essential cookies table', () => {
  const getServer = setupTestServer()
  const mswServer = setupMswServer()
  const tableName = 'Essential cookies'

  it('lists the name, purpose and expiry of each essential cookie', async () => {
    expect(await loadCookieRows({ server: getServer(), tableName })).toEqual([
      [
        'session',
        'Remembers the information you enter and confirms you’re signed in while you use the service',
        '4 hours'
      ],
      [
        'private-beta-access',
        'Remembers that you entered an invited email address, so you do not have to enter it on every page',
        'When the browser closes, or after 3 hours if you do not use the service'
      ],
      [
        'csrfToken',
        'Helps keep your information secure when you submit forms',
        'When the browser closes'
      ],
      [
        'cookie_policy',
        'Saves your cookie consent preferences and remembers that you’ve set them',
        '1 year'
      ]
    ])
  })

  it.each([
    {
      name: 'session',
      lifetime: '4 hours',
      attributes: /; Max-Age=14400;/,
      getCookieResponse: async () => {
        const { response } = await submitForm({
          requestUrl: COOKIE_ROUTE,
          server: getServer(),
          formData: { source: 'page' }
        })
        return response
      }
    },
    {
      name: 'private-beta-access',
      lifetime: 'until the browser closes',
      attributes: /^(?!.*(Max-Age|Expires))/,
      getCookieResponse: async () => {
        mockPrivateBetaUsersCheck(mswServer, { invitedEmails: [invitedEmail] })
        const { response } = await enterPrivateBetaEmail({
          server: getServer(),
          email: invitedEmail,
          clientIp: cookiesPageTestsAddress
        })
        return response
      }
    },
    {
      name: 'csrfToken',
      lifetime: 'until the browser closes',
      attributes: /^(?!.*(Max-Age|Expires))/,
      getCookieResponse: () =>
        withCsrfCheck(() =>
          getResponse({ server: getServer(), requestUrl: COOKIE_ROUTE })
        )
    },
    {
      name: 'cookie_policy',
      lifetime: '1 year',
      attributes: /; Max-Age=31536000;/,
      getCookieResponse: async () => {
        const { response } = await acceptAnalyticsCookies({
          server: getServer()
        })
        return response
      }
    }
  ])(
    'describes a $name cookie that the service sets to last $lifetime',
    async ({ name, attributes, getCookieResponse }) => {
      const response = await getCookieResponse()

      const [header] = cookieHeadersIn({ response, name })
      expect(header).toMatch(attributes)
    }
  )

  describe('when the lifetimes in config change', () => {
    const sessionTtl = config.get('session.cookie.ttl')
    const accessTtl = config.get('privateBeta.accessTtl')

    beforeEach(() => {
      config.set('session.cookie.ttl', 7200000)
      config.set('privateBeta.accessTtl', 18000000)
    })

    afterEach(() => {
      config.set('session.cookie.ttl', sessionTtl)
      config.set('privateBeta.accessTtl', accessTtl)
    })

    it('shows the new hours for the session and private beta access cookies', async () => {
      const [[, , sessionExpiry], [, , accessExpiry]] = await loadCookieRows({
        server: getServer(),
        tableName
      })

      expect(sessionExpiry).toBe('2 hours')
      expect(accessExpiry).toBe(
        'When the browser closes, or after 5 hours if you do not use the service'
      )
    })
  })
})

describe('Analytics cookie table', () => {
  const getServer = setupTestServer()

  it('lists the GA cookies _ga and _ga_* with an expiry of 2 years', async () => {
    const rows = await loadCookieRows({
      server: getServer(),
      tableName: 'Google Analytics cookies'
    })

    expect(rows.map(([name, , expires]) => [name, expires])).toEqual([
      ['_ga', '2 years'],
      ['_ga_*', '2 years']
    ])
  })
})

describe('GA cookie clearing script', () => {
  const getServer = setupTestServer()

  it.each([
    {
      label: 'analytics rejected',
      setup: async () => {
        const { cookie } = await submitForm({
          requestUrl: COOKIE_ROUTE,
          server: getServer(),
          formData: { analytics: 'no', source: 'page' }
        })
        return { cookie }
      }
    },
    {
      label: 'no cookie preference set',
      setup: async () => ({})
    }
  ])('renders GA cookie clearing script when $label', async ({ setup }) => {
    const { cookie } = await setup()
    const document = await loadPage({
      requestUrl: COOKIE_ROUTE,
      server: getServer(),
      cookie
    })
    const { getByTestId } = within(document.documentElement)
    expect(getByTestId('ga-cookie-clear')).toBeTruthy()
  })

  it('does not render GA cookie clearing script when analytics accepted', async () => {
    const { cookie } = await acceptAnalyticsCookies({ server: getServer() })
    const document = await loadPage({
      requestUrl: COOKIE_ROUTE,
      server: getServer(),
      cookie
    })
    const { queryByTestId } = within(document.documentElement)
    expect(queryByTestId('ga-cookie-clear')).toBeNull()
  })
})

describe('GTM script rendering', () => {
  const getServer = setupTestServer()

  beforeEach(() => {
    config.set('gtmId', testGtmContainerId)
  })

  afterEach(() => {
    config.set('gtmId', null)
  })

  it('renders GTM scripts when analytics accepted and gtmId is set', async () => {
    const { cookie } = await acceptAnalyticsCookies({ server: getServer() })
    const document = await loadPage({
      requestUrl: COOKIE_ROUTE,
      server: getServer(),
      cookie
    })
    const { getByTestId } = within(document.documentElement)

    const gtmHead = getByTestId('gtm-head')
    expect(gtmHead).toBeTruthy()
    expect(gtmHead.getAttribute('nonce')).toBeTruthy()
    expect(getByTestId('gtm-body')).toBeTruthy()

    expect(gtmHead.textContent).toContain("gtag('consent', 'default'")
    expect(gtmHead.textContent).toContain("'ad_storage': 'denied'")
    expect(gtmHead.textContent).toContain("'ad_user_data': 'denied'")
    expect(gtmHead.textContent).toContain("'ad_personalization': 'denied'")
    expect(gtmHead.textContent).toContain("'analytics_storage': 'granted'")
  })

  it('does not render GTM scripts when analytics is rejected', async () => {
    const { cookie } = await submitForm({
      requestUrl: COOKIE_ROUTE,
      server: getServer(),
      formData: { analytics: 'no', source: 'page' }
    })
    const document = await loadPage({
      requestUrl: COOKIE_ROUTE,
      server: getServer(),
      cookie
    })
    const { queryByTestId } = within(document.documentElement)

    expect(queryByTestId('gtm-head')).toBeNull()
    expect(queryByTestId('gtm-body')).toBeNull()
  })

  it('does not render GTM scripts when no cookie preference is set', async () => {
    const document = await loadPage({
      requestUrl: COOKIE_ROUTE,
      server: getServer()
    })
    const { queryByTestId } = within(document.documentElement)

    expect(queryByTestId('gtm-head')).toBeNull()
    expect(queryByTestId('gtm-body')).toBeNull()
  })

  it('does not render GTM scripts when gtmId is not set', async () => {
    config.set('gtmId', null)

    const { cookie } = await acceptAnalyticsCookies({ server: getServer() })
    const document = await loadPage({
      requestUrl: COOKIE_ROUTE,
      server: getServer(),
      cookie
    })
    const { queryByTestId } = within(document.documentElement)

    expect(queryByTestId('gtm-head')).toBeNull()
    expect(queryByTestId('gtm-body')).toBeNull()
  })
})

describe('Cookie redirect safety', () => {
  const getServer = setupTestServer()

  it('drops an unsafe redirectUrl from the page submit success redirect', async () => {
    const { response } = await submitForm({
      requestUrl: COOKIE_ROUTE,
      server: getServer(),
      formData: {
        analytics: 'yes',
        source: 'page',
        redirectUrl: '/\\evil.example.com'
      }
    })

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe('/cookies?success=true')
  })

  it.each(unsafeRedirectUrls)(
    'redirects a banner submit with %s back to the start page',
    async (_, redirectUrl) => {
      const { response } = await submitForm({
        requestUrl: COOKIE_ROUTE,
        server: getServer(),
        formData: { analytics: 'yes', source: 'banner', redirectUrl }
      })

      expect(response.statusCode).toBe(303)
      expect(response.headers.location).toBe(
        '/manage/start-page?cookies_updated=1'
      )
    }
  )

  it('links back to a safe redirectUrl from the success banner', async () => {
    const document = await loadPage({
      requestUrl: `${COOKIE_ROUTE}?success=true&redirectUrl=/quote/boundary-type`,
      server: getServer()
    })

    const bannerLink = within(document.documentElement).getByRole('link', {
      name: 'Go back to the previous page'
    })
    expect(bannerLink.getAttribute('href')).toBe('/quote/boundary-type')
  })

  it('links back to the start page from the success banner when redirectUrl hides a tab', async () => {
    const document = await loadPage({
      requestUrl: `${COOKIE_ROUTE}?success=true&redirectUrl=/%09/evil.example.com`,
      server: getServer()
    })

    const bannerLink = within(document.documentElement).getByRole('link', {
      name: 'Go back to the previous page'
    })
    expect(bannerLink.getAttribute('href')).toBe('/manage/start-page')
  })
})
