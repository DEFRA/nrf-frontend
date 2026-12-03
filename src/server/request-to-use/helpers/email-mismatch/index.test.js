import { describe, expect, it } from 'vitest'
import { hasEmailMismatch } from './index.js'

const quote = { email: 'test@example.com' }

describe('hasEmailMismatch', () => {
  it('is true when the signed-in email address differs from the quote email', () => {
    expect(
      hasEmailMismatch({
        signedInUser: { email: 'signed-in@example.com' },
        quote
      })
    ).toBe(true)
  })

  it.each([
    { scenario: 'the email addresses match', email: 'test@example.com' },
    {
      scenario: 'they differ only in case and surrounding spaces',
      email: '  TEST@example.com '
    },
    { scenario: 'the account has no email address', email: undefined },
    { scenario: 'the account email address is blank', email: '' },
    { scenario: 'the account email address is not an email', email: 'user-123' }
  ])('is false when $scenario', ({ email }) => {
    expect(hasEmailMismatch({ signedInUser: { email }, quote })).toBe(false)
  })

  it.each([
    {
      scenario: 'the user is signed out',
      signedInUser: undefined,
      quote
    },
    {
      scenario: 'the quote has no email address',
      signedInUser: { email: 'signed-in@example.com' },
      quote: {}
    }
  ])('is false when $scenario', (params) => {
    expect(hasEmailMismatch(params)).toBe(false)
  })
})
