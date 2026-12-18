import { afterEach, beforeEach } from 'vitest'

export const MINUTE_MS = 60 * 1000

/**
 * Moves the clock only, for the tests of the block it is called in. The cache
 * layer compares its entries with the clock, so a period can pass with no
 * real wait while timers, and so the Redis connection, keep running.
 */
export const fakeDate = () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
  })

  afterEach(() => {
    vi.useRealTimers()
  })
}
