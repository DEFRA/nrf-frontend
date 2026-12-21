import { getByRole, getByText } from '@testing-library/dom'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import { accessCookieHeadersIn } from '../../../test-utils/access-cookie.js'
import { expectInputError } from '../../../test-utils/assertions.js'
import { clearPrivateBetaRateLimit } from '../../../test-utils/clear-private-beta-rate-limit.js'
import { enterPrivateBetaEmail } from '../../../test-utils/enter-private-beta-email.js'
import { emailErrorMessages } from '../../../test-utils/fixtures/email-error-messages.js'
import { malformedEmail } from '../../../test-utils/fixtures/emails.js'
import {
  clientIpAddress,
  otherClientIpAddress
} from '../../../test-utils/fixtures/ip-addresses.js'
import {
  errorPageHeading,
  privateBetaAccessEmailLabel
} from '../../../test-utils/fixtures/page-titles.js'
import {
  invitedEmail,
  uninvitedEmail
} from '../../../test-utils/fixtures/private-beta.js'
import { loadPage } from '../../../test-utils/load-page.js'
import { mockPrivateBetaUsersCheck } from '../../../test-utils/mock-private-beta-users-check.js'
import { refusePrivateBetaAttempts } from '../../../test-utils/refuse-private-beta-attempts.js'
import { setupMswServer } from '../../../test-utils/setup-msw-server.js'
import { setupTestServer } from '../../../test-utils/setup-test-server.js'
import { unreachableRedis } from '../../../test-utils/unreachable-redis.js'
import { createPrivateBetaRateLimiter } from '../helpers/private-beta-rate-limit/index.js'

const ACCESS_PAGE_PATH = '/private-beta-signup'
const START_PAGE_PATH = '/manage/start-page'
const REFUSED_LOCATION = `${ACCESS_PAGE_PATH}#`
const inputLabel = privateBetaAccessEmailLabel
// The allowance the config sets
const LIMIT = 3
// The status of each submit once an address has used up the limit
const ANSWERS_OVER_THE_LIMIT = [303, 303, 303, 429]
// The window the limiter sets
const WINDOW_SECONDS = 1
// Long enough that the submits of a test that only counts them land inside
// the window on a slow runner, where Redis keeps the time and no fake clock
// can move it on
const COUNTING_WINDOW_SECONDS = 5
// Longer than the window
const WINDOW_PASSED_MS = 1200

describe('Private beta access page rate limiting', () => {
  const getServer = setupTestServer()
  const mswServer = setupMswServer()
  const limiter = () => getServer().app.privateBetaRateLimiter

  beforeAll(() => {
    limiter().duration = COUNTING_WINDOW_SECONDS
  })

  beforeEach(async () => {
    await clearPrivateBetaRateLimit({
      server: getServer(),
      addresses: [clientIpAddress, otherClientIpAddress]
    })
  })

  afterAll(() => {
    limiter().duration = WINDOW_SECONDS
  })

  it('lets three refused attempts from an address through, then answers the next with the error page without asking the backend', async () => {
    const requests = mockPrivateBetaUsersCheck(mswServer)

    const attempts = await refusePrivateBetaAttempts({
      server: getServer(),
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
    const server = getServer()

    const entry = await enterPrivateBetaEmail({
      server,
      email: invitedEmail,
      clientIp: clientIpAddress
    })
    const attempts = await refusePrivateBetaAttempts({
      server,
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
    const server = getServer()

    const rejected = await refusePrivateBetaAttempts({
      server,
      clientIp: clientIpAddress,
      count: LIMIT + 1,
      email: malformedEmail
    })
    const form = await loadPage({
      requestUrl: ACCESS_PAGE_PATH,
      server,
      cookie: rejected.at(-1).cookie
    })
    expectInputError({
      document: form,
      inputLabel,
      errorMessage: emailErrorMessages.format
    })

    const attempts = await refusePrivateBetaAttempts({
      server,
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
    const server = getServer()
    await refusePrivateBetaAttempts({
      server,
      clientIp: clientIpAddress,
      count: LIMIT + 1
    })

    const attempt = await enterPrivateBetaEmail({
      server,
      email: uninvitedEmail,
      clientIp: otherClientIpAddress
    })

    expect(attempt.response.statusCode).toBe(303)
    expect(attempt.response.headers.location).toBe(REFUSED_LOCATION)
    const form = await loadPage({
      requestUrl: ACCESS_PAGE_PATH,
      server,
      cookie: attempt.cookie
    })
    expectInputError({
      document: form,
      inputLabel,
      errorMessage: emailErrorMessages.notInvited
    })
    expect(requests).toHaveLength(LIMIT + 1)
  })

  it('holds an address for the window, telling it how long to wait, then lets it try again', async () => {
    mockPrivateBetaUsersCheck(mswServer)
    const server = getServer()
    limiter().duration = WINDOW_SECONDS

    try {
      const attempts = await refusePrivateBetaAttempts({
        server,
        clientIp: clientIpAddress,
        count: LIMIT + 1
      })

      expect(attempts.map((attempt) => attempt.response.statusCode)).toEqual(
        ANSWERS_OVER_THE_LIMIT
      )
      expect(attempts.at(-1).response.headers['retry-after']).toBe('1')

      await new Promise((resolve) => setTimeout(resolve, WINDOW_PASSED_MS))

      const attempt = await enterPrivateBetaEmail({
        server,
        email: uninvitedEmail,
        clientIp: clientIpAddress
      })

      expect(attempt.response.statusCode).toBe(303)
      expect(attempt.response.headers.location).toBe(REFUSED_LOCATION)
      const form = await loadPage({
        requestUrl: ACCESS_PAGE_PATH,
        server,
        cookie: attempt.cookie
      })
      expectInputError({
        document: form,
        inputLabel,
        errorMessage: emailErrorMessages.notInvited
      })
    } finally {
      limiter().duration = COUNTING_WINDOW_SECONDS
    }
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
