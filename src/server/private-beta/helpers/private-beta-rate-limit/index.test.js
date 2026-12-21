import { getByRole, getByText } from '@testing-library/dom'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import { config } from '../../../../config/config.js'
import { accessCookieHeadersIn } from '../../../../test-utils/access-cookie.js'
import { emailErrorMessages } from '../../../../test-utils/fixtures/email-error-messages.js'
import { malformedEmail } from '../../../../test-utils/fixtures/emails.js'
import {
  clientIpAddress,
  otherClientIpAddress
} from '../../../../test-utils/fixtures/ip-addresses.js'
import { errorPageHeading } from '../../../../test-utils/fixtures/page-titles.js'
import {
  invitedEmail,
  uninvitedEmail
} from '../../../../test-utils/fixtures/private-beta.js'
import { enterPrivateBetaEmail } from '../../../../test-utils/enter-private-beta-email.js'
import { loadPage } from '../../../../test-utils/load-page.js'
import { mockLogger } from '../../../../test-utils/mock-logger.js'
import { mockPrivateBetaUsersCheck } from '../../../../test-utils/mock-private-beta-users-check.js'
import { setupMswServer } from '../../../../test-utils/setup-msw-server.js'
import { setupTestServer } from '../../../../test-utils/setup-test-server.js'
import { unreachableRedis } from '../../../../test-utils/unreachable-redis.js'
import { createPrivateBetaRateLimiter } from './index.js'

vi.mock(import('../../../common/helpers/logging/logger.js'), async () =>
  (await import('../../../../test-utils/mock-logger.js')).mockLoggerModule()
)

const ACCESS_PAGE_PATH = '/private-beta-signup'
const START_PAGE_PATH = '/manage/start-page'
const REFUSED_LOCATION = `${ACCESS_PAGE_PATH}#`
// The limit the config sets outside tests
const LIMIT = 3
// The status of each submit once an address has used up the limit
const ANSWERS_OVER_THE_LIMIT = [303, 303, 303, 429]
const RATE_LIMITED_ACTION = 'private-beta-access-rate-limited'
const RATE_LIMITED_MESSAGE =
  'Private beta access attempt turned away by the rate limit'
// Long enough that the submits of a test that only counts them land inside
// the window on a slow runner, where Redis keeps the time and no fake clock
// can move it on
const COUNTING_WINDOW_SECONDS = 5
// The window the config sets
const WINDOW_SECONDS = 1
// Longer than that window
const WINDOW_PASSED_MS = 1200

describe('Private beta access rate limit', () => {
  const getServer = setupTestServer()
  const mswServer = setupMswServer()
  const limiter = () => getServer().app.privateBetaRateLimiter
  const pointsUnderTest = config.get('privateBeta.rateLimit.points')
  const durationUnderTest = config.get('privateBeta.rateLimit.durationSeconds')
  const addresses = [clientIpAddress, otherClientIpAddress]

  beforeAll(() => {
    limiter().points = LIMIT
    limiter().duration = COUNTING_WINDOW_SECONDS
  })

  beforeEach(async () => {
    await Promise.all(addresses.map((clientIp) => limiter().delete(clientIp)))
  })

  afterAll(() => {
    limiter().points = pointsUnderTest
    limiter().duration = durationUnderTest
  })

  /**
   * Sends refused attempts from an address, one after another.
   * @param {{ clientIp: string, count: number, email?: string }} params email: the address to enter, which the invite list refuses
   * @returns {Promise<import('../../../../test-utils/submit-form.js').SubmitFormResult[]>} what each attempt answered
   */
  const refuseInTurn = async ({ clientIp, count, email = uninvitedEmail }) => {
    const attempts = []
    for (let attempt = 0; attempt < count; attempt++) {
      attempts.push(
        await enterPrivateBetaEmail({ server: getServer(), email, clientIp })
      )
    }
    return attempts
  }

  /**
   * The access page as the browser sees it after a submit that sent it back.
   * @param {import('../../../../test-utils/submit-form.js').SubmitFormResult} attempt
   * @returns {Promise<Document>}
   */
  const formAfter = (attempt) =>
    loadPage({
      requestUrl: ACCESS_PAGE_PATH,
      server: getServer(),
      cookie: attempt.cookie
    })

  /**
   * @param {Document} document
   * @returns {HTMLElement} the error summary's link to the not invited error
   */
  const notInvitedError = (document) =>
    getByRole(document, 'link', { name: emailErrorMessages.notInvited })

  it('lets three refused attempts from an address through, then answers the next with the error page without asking the backend', async () => {
    const requests = mockPrivateBetaUsersCheck(mswServer)

    const attempts = await refuseInTurn({
      clientIp: clientIpAddress,
      count: LIMIT + 1
    })

    expect(attempts.map((attempt) => attempt.response.statusCode)).toEqual(
      ANSWERS_OVER_THE_LIMIT
    )
    expect(requests).toHaveLength(LIMIT)
    const limited = attempts.at(-1)
    expect(getByText(limited.document, 'Try again later.')).toBeInTheDocument()
  })

  it('does not count an invited address towards the limit', async () => {
    const requests = mockPrivateBetaUsersCheck(mswServer, {
      invitedEmails: [invitedEmail]
    })

    const entry = await enterPrivateBetaEmail({
      server: getServer(),
      email: invitedEmail,
      clientIp: clientIpAddress
    })
    const attempts = await refuseInTurn({
      clientIp: clientIpAddress,
      count: LIMIT
    })

    expect(entry.response.headers.location).toBe(START_PAGE_PATH)
    expect(attempts.map((attempt) => attempt.response.statusCode)).toEqual([
      303, 303, 303
    ])
    expect(requests).toHaveLength(LIMIT + 1)
  })

  it('does not count a submit that fails validation', async () => {
    const requests = mockPrivateBetaUsersCheck(mswServer)

    const rejected = await refuseInTurn({
      clientIp: clientIpAddress,
      count: LIMIT + 1,
      email: malformedEmail
    })
    const form = await formAfter(rejected.at(-1))

    expect(
      getByRole(form, 'link', { name: emailErrorMessages.format })
    ).toBeInTheDocument()
    const attempts = await refuseInTurn({
      clientIp: clientIpAddress,
      count: LIMIT + 1
    })
    expect(attempts.map((attempt) => attempt.response.statusCode)).toEqual(
      ANSWERS_OVER_THE_LIMIT
    )
    expect(requests).toHaveLength(LIMIT)
  })

  it('counts attempts sent at the same moment', async () => {
    const requests = mockPrivateBetaUsersCheck(mswServer)

    const attempts = await Promise.all(
      Array.from({ length: LIMIT + 1 }, () =>
        enterPrivateBetaEmail({
          server: getServer(),
          email: uninvitedEmail,
          clientIp: clientIpAddress
        })
      )
    )
    const statuses = attempts.map((attempt) => attempt.response.statusCode)

    expect(statuses.toSorted((first, second) => first - second)).toEqual(
      ANSWERS_OVER_THE_LIMIT
    )
    expect(requests).toHaveLength(LIMIT)
    const limited = attempts.find(
      (attempt) => attempt.response.statusCode === 429
    )
    expect(getByText(limited.document, 'Try again later.')).toBeInTheDocument()
  })

  it('leaves another address alone while the first is over the limit', async () => {
    const requests = mockPrivateBetaUsersCheck(mswServer)
    await refuseInTurn({ clientIp: clientIpAddress, count: LIMIT + 1 })

    const attempt = await enterPrivateBetaEmail({
      server: getServer(),
      email: uninvitedEmail,
      clientIp: otherClientIpAddress
    })

    expect(attempt.response.statusCode).toBe(303)
    expect(attempt.response.headers.location).toBe(REFUSED_LOCATION)
    expect(notInvitedError(await formAfter(attempt))).toBeInTheDocument()
    expect(requests).toHaveLength(LIMIT + 1)
  })

  it('holds an address for the window, telling it how long to wait, then lets it try again', async () => {
    mockPrivateBetaUsersCheck(mswServer)
    limiter().duration = WINDOW_SECONDS

    try {
      const attempts = await refuseInTurn({
        clientIp: clientIpAddress,
        count: LIMIT + 1
      })

      expect(attempts.map((attempt) => attempt.response.statusCode)).toEqual(
        ANSWERS_OVER_THE_LIMIT
      )
      expect(attempts.at(-1).response.headers['retry-after']).toBe('1')

      await new Promise((resolve) => setTimeout(resolve, WINDOW_PASSED_MS))

      const attempt = await enterPrivateBetaEmail({
        server: getServer(),
        email: uninvitedEmail,
        clientIp: clientIpAddress
      })

      expect(attempt.response.statusCode).toBe(303)
      expect(attempt.response.headers.location).toBe(REFUSED_LOCATION)
      expect(notInvitedError(await formAfter(attempt))).toBeInTheDocument()
    } finally {
      limiter().duration = COUNTING_WINDOW_SECONDS
    }
  })

  it('logs a limited attempt, naming neither the address nor the email address', async () => {
    mockPrivateBetaUsersCheck(mswServer)
    await refuseInTurn({ clientIp: clientIpAddress, count: LIMIT + 1 })

    const limitedAttempts = mockLogger.warn.mock.calls.filter(
      ([context]) => context.event.action === RATE_LIMITED_ACTION
    )

    expect(limitedAttempts).toEqual([
      [{ event: { action: RATE_LIMITED_ACTION } }, RATE_LIMITED_MESSAGE]
    ])
  })

  it('shows the error page, and gives no access, when the limiter cannot be reached', async () => {
    const requests = mockPrivateBetaUsersCheck(mswServer, {
      invitedEmails: [invitedEmail]
    })
    const server = getServer()
    const reachableLimiter = limiter()
    server.app.privateBetaRateLimiter =
      createPrivateBetaRateLimiter(unreachableRedis())

    try {
      const { response, document } = await enterPrivateBetaEmail({
        server,
        email: invitedEmail,
        clientIp: clientIpAddress
      })

      expect(response.statusCode).toBe(500)
      expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
        errorPageHeading
      )
      expect(accessCookieHeadersIn(response)).toHaveLength(0)
      expect(requests).toHaveLength(0)
    } finally {
      server.app.privateBetaRateLimiter = reachableLimiter
    }
  })
})
