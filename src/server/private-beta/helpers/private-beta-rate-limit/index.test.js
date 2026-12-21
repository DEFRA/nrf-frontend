import { RateLimiterMemory } from 'rate-limiter-flexible'
import { describe, it } from 'vitest'
import { createMockRateLimitRequest } from '../../../../test-utils/create-mock-rate-limit-request.js'
import { createMockRedirectToolkit } from '../../../../test-utils/create-mock-redirect-toolkit.js'
import { clientIpAddress } from '../../../../test-utils/fixtures/ip-addresses.js'
import { mockLogger } from '../../../../test-utils/mock-logger.js'
import { unreachableRedis } from '../../../../test-utils/unreachable-redis.js'
import {
  createPrivateBetaRateLimiter,
  privateBetaRateLimitPre,
  refundInvitedAttempt
} from './index.js'

vi.mock(import('../../../common/helpers/logging/logger.js'), async () =>
  (await import('../../../../test-utils/mock-logger.js')).mockLoggerModule()
)

// The allowance the config sets
const LIMIT = 3
const RATE_LIMITED_ACTION = 'private-beta-access-rate-limited'
const RATE_LIMITED_MESSAGE =
  'Private beta access attempt turned away by the rate limit'

describe('Private beta rate limiter', () => {
  it('is built with the configured allowance, a one second window and a name of its own for its keys', () => {
    const limiter = createPrivateBetaRateLimiter(unreachableRedis())

    expect(limiter).toMatchObject({
      points: 3,
      duration: 1,
      keyPrefix: 'private-beta-rate-limit'
    })
  })

  it('lets an attempt through while the address is under the allowance', async () => {
    const limiter = new RateLimiterMemory({ points: LIMIT, duration: 1 })
    const h = createMockRedirectToolkit()
    const request = createMockRateLimitRequest({
      limiter,
      clientIp: clientIpAddress
    })

    const answer = await privateBetaRateLimitPre.method(request, h)

    expect(answer).toBe(h.continue)
  })

  it('answers the attempt over the allowance with a 429 saying how long to wait, and logs it naming no address', async () => {
    const limiter = new RateLimiterMemory({ points: LIMIT, duration: 1 })
    const h = createMockRedirectToolkit()
    const request = createMockRateLimitRequest({
      limiter,
      clientIp: clientIpAddress
    })
    for (let attempt = 0; attempt < LIMIT; attempt++) {
      await privateBetaRateLimitPre.method(request, h)
    }

    const error = await privateBetaRateLimitPre
      .method(request, h)
      .catch((caught) => caught)

    expect(error).toMatchObject({
      isBoom: true,
      output: { statusCode: 429, headers: { 'retry-after': '1' } }
    })
    expect(mockLogger.warn).toHaveBeenCalledExactlyOnceWith(
      { event: { action: RATE_LIMITED_ACTION } },
      RATE_LIMITED_MESSAGE
    )
  })

  it('counts against the address the proxy recorded, whatever address the caller claims', async () => {
    const limiter = new RateLimiterMemory({ points: LIMIT, duration: 1 })
    const h = createMockRedirectToolkit()

    const answers = []
    for (let claim = 1; claim <= LIMIT + 1; claim++) {
      const request = createMockRateLimitRequest({
        limiter,
        clientIp: clientIpAddress,
        claimedIp: `192.0.2.${claim}`
      })
      answers.push(
        await privateBetaRateLimitPre.method(request, h).then(
          () => 'counted',
          (error) => error.output.statusCode
        )
      )
    }

    expect(answers).toEqual(['counted', 'counted', 'counted', 429])
  })

  it('gives an invited attempt back the point it took', async () => {
    const limiter = new RateLimiterMemory({ points: LIMIT, duration: 1 })
    const request = createMockRateLimitRequest({
      limiter,
      clientIp: clientIpAddress
    })
    await limiter.consume(clientIpAddress)

    await refundInvitedAttempt(request)

    expect((await limiter.get(clientIpAddress)).consumedPoints).toBe(0)
  })

  it('passes on a failure of its store, so that nobody is let in uncounted', async () => {
    const h = createMockRedirectToolkit()
    const request = createMockRateLimitRequest({
      limiter: createPrivateBetaRateLimiter(unreachableRedis()),
      clientIp: clientIpAddress
    })

    const error = await privateBetaRateLimitPre
      .method(request, h)
      .catch((caught) => caught)

    expect(error).toBeInstanceOf(Error)
    expect(error.isBoom).toBeUndefined()
    expect(mockLogger.warn).not.toHaveBeenCalled()
  })
})
