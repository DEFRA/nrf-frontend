import { within } from '@testing-library/dom'
import { ANALYTICS_INTERNAL_ROUTE } from '../cookies/helpers/constants.js'
import { config } from '../../config/config.js'
import { setupTestServer } from '../../test-utils/setup-test-server.js'
import { loadPage } from '../../test-utils/load-page.js'
import { submitForm } from '../../test-utils/submit-form.js'
import { testGtmContainerId } from '../../test-utils/fixtures/test-gtm-container-id.js'
import { acceptAnalyticsCookies } from '../../test-utils/accept-analytics-cookies.js'
import { cookieHeadersIn } from '../../test-utils/cookie-headers.js'

const disableCookieName = 'disable_analytics_audit'

describe('Analytics internal page', () => {
  const getServer = setupTestServer()

  it('renders the page heading and radios', async () => {
    const document = await loadPage({
      requestUrl: ANALYTICS_INTERNAL_ROUTE,
      server: getServer()
    })

    const main = document.querySelector('main')
    const { getAllByRole, getByRole } = within(main)
    const headings = getAllByRole('heading', { level: 1 })
    expect(
      headings.some(
        (h) => h.textContent.trim() === 'Enable analytics and audit events'
      )
    ).toBe(true)
    expect(getByRole('radio', { name: 'Yes' })).toBeTruthy()
    expect(getByRole('radio', { name: 'No' })).toBeTruthy()
  })

  it('pre-selects Yes when disable cookie is absent', async () => {
    const document = await loadPage({
      requestUrl: ANALYTICS_INTERNAL_ROUTE,
      server: getServer()
    })

    const { getByRole } = within(document.querySelector('main'))
    expect(getByRole('radio', { name: 'Yes' }).checked).toBe(true)
    expect(getByRole('radio', { name: 'No' }).checked).toBe(false)
  })

  it('pre-selects No when disable cookie is present', async () => {
    const { cookie } = await submitForm({
      requestUrl: ANALYTICS_INTERNAL_ROUTE,
      server: getServer(),
      formData: { analyticsEnabled: 'no' }
    })

    const document = await loadPage({
      requestUrl: ANALYTICS_INTERNAL_ROUTE,
      server: getServer(),
      cookie
    })

    const { getByRole } = within(document.querySelector('main'))
    expect(getByRole('radio', { name: 'No' }).checked).toBe(true)
    expect(getByRole('radio', { name: 'Yes' }).checked).toBe(false)
  })

  it('sets disable cookie when No is submitted', async () => {
    const { response } = await submitForm({
      requestUrl: ANALYTICS_INTERNAL_ROUTE,
      server: getServer(),
      formData: { analyticsEnabled: 'no' }
    })

    expect(response.statusCode).toBe(303)
    const [header] = cookieHeadersIn({ response, name: disableCookieName })
    expect(header).toMatch(/^disable_analytics_audit=1;/)
  })

  it('clears disable cookie when Yes is submitted', async () => {
    const { cookie } = await submitForm({
      requestUrl: ANALYTICS_INTERNAL_ROUTE,
      server: getServer(),
      formData: { analyticsEnabled: 'no' }
    })

    const { response } = await submitForm({
      requestUrl: ANALYTICS_INTERNAL_ROUTE,
      server: getServer(),
      formData: { analyticsEnabled: 'yes' },
      cookie
    })

    expect(response.statusCode).toBe(303)
    const [header] = cookieHeadersIn({ response, name: disableCookieName })
    expect(header).toMatch(/; Max-Age=0;/)
  })

  it('shows the analytics disabled banner when disable cookie is set', async () => {
    const { cookie } = await submitForm({
      requestUrl: ANALYTICS_INTERNAL_ROUTE,
      server: getServer(),
      formData: { analyticsEnabled: 'no' }
    })

    const document = await loadPage({
      requestUrl: '/manage/start-page',
      server: getServer(),
      cookie
    })

    const { queryByTestId } = within(document.documentElement)
    expect(queryByTestId('analytics-disabled-banner')).toBeTruthy()
  })

  it('does not show the analytics disabled banner when disable cookie is absent', async () => {
    const document = await loadPage({
      requestUrl: '/manage/start-page',
      server: getServer()
    })

    const { queryByTestId } = within(document.documentElement)
    expect(queryByTestId('analytics-disabled-banner')).toBeNull()
  })
})

describe('GTM suppression via disable_analytics_audit cookie', () => {
  const getServer = setupTestServer()

  beforeEach(() => {
    config.set('gtmId', testGtmContainerId)
  })

  afterEach(() => {
    config.set('gtmId', null)
  })

  it('suppresses GTM scripts when disable cookie is set', async () => {
    const { cookie } = await submitForm({
      requestUrl: ANALYTICS_INTERNAL_ROUTE,
      server: getServer(),
      formData: { analyticsEnabled: 'no' }
    })

    const document = await loadPage({
      requestUrl: '/manage/start-page',
      server: getServer(),
      cookie
    })

    const { queryByTestId } = within(document.documentElement)
    expect(queryByTestId('gtm-head')).toBeNull()
    expect(queryByTestId('gtm-body')).toBeNull()
  })

  it('renders GTM scripts when disable cookie is absent', async () => {
    const { cookie: analyticsPermissionCookie } = await acceptAnalyticsCookies({
      server: getServer()
    })
    const { cookie } = await submitForm({
      requestUrl: ANALYTICS_INTERNAL_ROUTE,
      server: getServer(),
      formData: { analyticsEnabled: 'yes' },
      cookie: analyticsPermissionCookie
    })

    const document = await loadPage({
      requestUrl: '/manage/start-page',
      server: getServer(),
      cookie
    })

    const { getByTestId } = within(document.documentElement)
    expect(getByTestId('gtm-head')).toBeTruthy()
  })
})
