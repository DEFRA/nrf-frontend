import { describe, expect, it } from 'vitest'
import { hasContinuedWithEmail, hasEmailMismatch } from './index.js'
import {
  anotherDefraIdAccountEmail,
  defraIdAccountEmail,
  mockUser
} from '../../../../test-utils/fixtures/mock-user.js'
import { continuedEmailCheck } from '../../../../test-utils/fixtures/check-your-answers-sessions.js'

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

describe('hasContinuedWithEmail', () => {
  it('is true for the account that chose to continue', () => {
    expect(
      hasContinuedWithEmail({
        signin: continuedEmailCheck,
        signedInUser: { email: ` ${defraIdAccountEmail.toUpperCase()} ` }
      })
    ).toBe(true)
  })

  it.each([
    {
      scenario: 'another account has signed in',
      signedInUser: { email: anotherDefraIdAccountEmail }
    },
    { scenario: 'the user is signed out', signedInUser: undefined }
  ])('is false when $scenario', ({ signedInUser }) => {
    expect(
      hasContinuedWithEmail({ signin: continuedEmailCheck, signedInUser })
    ).toBe(false)
  })

  it.each([
    {
      scenario: 'the user chose to sign in again',
      signin: { checkEmail: 'different-email' }
    },
    { scenario: 'the user has not answered', signin: undefined },
    {
      scenario: 'the answer was saved without an email address',
      signin: { checkEmail: 'continue' }
    }
  ])('is false when $scenario', ({ signin }) => {
    expect(
      hasContinuedWithEmail({
        signin,
        signedInUser: { email: defraIdAccountEmail }
      })
    ).toBe(false)
  })
})
