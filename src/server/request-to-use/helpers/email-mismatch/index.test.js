import { describe, expect, it } from 'vitest'
import { hasEmailMismatch } from './index.js'
import {
  defraIdAccountEmail,
  mockUser
} from '../../../../test-utils/fixtures/mock-user.js'

// The quote fixtures were created with the mock user's email address
const quote = { email: mockUser.email }

describe('hasEmailMismatch', () => {
  it('is true when the signed-in email address differs from the quote email', () => {
    expect(
      hasEmailMismatch({
        signedInUser: { email: defraIdAccountEmail },
        quote
      })
    ).toBe(true)
  })

  it.each([
    { scenario: 'the email addresses match', email: mockUser.email },
    {
      scenario: 'they differ only in case and surrounding spaces',
      email: `  ${mockUser.email.toUpperCase()} `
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
      signedInUser: { email: defraIdAccountEmail },
      quote: {}
    }
  ])('is false when $scenario', (params) => {
    expect(hasEmailMismatch(params)).toBe(false)
  })
})
