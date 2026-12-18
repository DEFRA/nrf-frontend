import { getByRole, within } from '@testing-library/dom'
import { emailErrorMessages } from '../../../test-utils/fixtures/email-error-messages.js'
import {
  accessCookieName,
  invitedEmail,
  maskedUninvitedEmail,
  uninvitedEmail
} from '../../../test-utils/fixtures/private-beta.js'
import { getResponseAndCookie } from '../../../test-utils/get-response-and-cookie.js'
import { loadPage } from '../../../test-utils/load-page.js'
import { mockLogger } from '../../../test-utils/mock-logger.js'
import { mockPrivateBetaUsersCheck } from '../../../test-utils/mock-private-beta-users-check.js'
import { setupMswServer } from '../../../test-utils/setup-msw-server.js'
import { setupTestServer } from '../../../test-utils/setup-test-server.js'
import { submitForm } from '../../../test-utils/submit-form.js'
import { withPrivateBetaAccessRequired } from '../../../test-utils/with-private-beta-access-required.js'

vi.mock(import('../../common/helpers/logging/logger.js'), async () =>
  (await import('../../../test-utils/mock-logger.js')).mockLoggerModule()
)

const ACCESS_PAGE_PATH = '/private-beta-signup'
const START_PAGE_PATH = '/manage/start-page'
const COOKIES_PATH = '/cookies'
const accessCookieHeader = new RegExp(`^${accessCookieName}=[0-9a-f-]{36};`)

describe('Private beta access page submit', () => {
  const getServer = setupTestServer()
  const mswServer = setupMswServer()

  const submitEmail = (email) =>
    submitForm({
      requestUrl: ACCESS_PAGE_PATH,
      server: getServer(),
      formData: { email }
    })

  /**
   * @param {import('@hapi/hapi').ServerInjectResponse} response
   * @returns {string[]} the Set-Cookie headers of the response that set the access cookie
   */
  const accessCookiesIn = (response) =>
    (response.headers['set-cookie'] ?? []).filter((header) =>
      accessCookieHeader.test(header)
    )

  it('asks the backend whether the address is invited, with the address in the request body', async () => {
    const requests = mockPrivateBetaUsersCheck(mswServer, {
      invitedEmails: [invitedEmail]
    })

    const { response } = await submitEmail(invitedEmail)

    expect(requests).toEqual([{ email: invitedEmail }])
    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(START_PAGE_PATH)
  })

  it('gives the browser access in a cookie', async () => {
    mockPrivateBetaUsersCheck(mswServer, { invitedEmails: [invitedEmail] })

    const { response } = await submitEmail(invitedEmail)

    expect(accessCookiesIn(response)).toHaveLength(1)
  })

  it('sends the user back to the form with the error and the address when the address is not invited', async () => {
    mockPrivateBetaUsersCheck(mswServer)

    const { response, cookie } = await submitEmail(uninvitedEmail)

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(`${ACCESS_PAGE_PATH}#`)

    const document = await loadPage({
      requestUrl: ACCESS_PAGE_PATH,
      server: getServer(),
      cookie
    })
    const errorLink = within(getByRole(document, 'alert')).getByRole('link', {
      name: emailErrorMessages.notInvited
    })
    expect(document.querySelector(errorLink.getAttribute('href'))).toHaveValue(
      uninvitedEmail
    )
  })

  it('gives no access when the address is not invited', async () => {
    mockPrivateBetaUsersCheck(mswServer)

    const { response } = await submitEmail(uninvitedEmail)

    expect(accessCookiesIn(response)).toHaveLength(0)
  })

  it('logs the refused address masked', async () => {
    mockPrivateBetaUsersCheck(mswServer)

    await submitEmail(uninvitedEmail)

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

    const { response } = await submitEmail(invitedEmail)

    expect(response.statusCode).toBe(500)
    expect(accessCookiesIn(response)).toHaveLength(0)
  })

  it('sends the user to the page that was remembered for them', async () => {
    mockPrivateBetaUsersCheck(mswServer, { invitedEmails: [invitedEmail] })

    await withPrivateBetaAccessRequired(async () => {
      const refused = await getResponseAndCookie({
        server: getServer(),
        requestUrl: COOKIES_PATH
      })
      const { response } = await submitForm({
        requestUrl: ACCESS_PAGE_PATH,
        server: getServer(),
        formData: { email: invitedEmail },
        cookie: refused.cookie
      })

      expect(response.statusCode).toBe(303)
      expect(response.headers.location).toBe(COOKIES_PATH)
    })
  })
})
