import { describe, it, expect } from 'vitest'
import getNextPage from './get-next-page.js'

describe('enter-email getNextPage', () => {
  it.each([
    {
      scenario: 'a quote matched and is not committed',
      result: { matched: true, committed: false },
      expected: '/request-to-use/email-confirmation'
    },
    {
      scenario: 'a quote matched and is committed',
      result: { matched: true, committed: true },
      expected: '/request-to-use/already-committed'
    },
    {
      scenario: 'no quote matched',
      result: { matched: false, committed: false },
      expected: '/request-to-use/quote-not-matched'
    }
  ])('goes to $expected when $scenario', ({ result, expected }) => {
    expect(getNextPage(result)).toBe(expected)
  })
})
