import { describe, expect, it } from 'vitest'
import { getRequestEmailAddress } from './index.js'
import { reviewQuoteSession } from '../../../../test-utils/fixtures/session.js'
import {
  defraIdAccountEmail,
  mockUser
} from '../../../../test-utils/fixtures/mock-user.js'

// The quote fixture was created with the mock user's email address
const quote = reviewQuoteSession.quote
const { email: _email, ...accountWithoutEmail } = mockUser

describe('getRequestEmailAddress', () => {
  it.each([
    ['signed out', { quote }, mockUser.email],
    [
      'signed in with an email address different from the quote email',
      { signedInUser: { email: defraIdAccountEmail }, quote },
      defraIdAccountEmail
    ],
    [
      'signed in with the same email address as the quote',
      { signedInUser: { email: mockUser.email }, quote },
      mockUser.email
    ],
    [
      'signed in with no email address',
      { signedInUser: accountWithoutEmail, quote },
      undefined
    ],
    ['signed out with no saved quote', { quote: null }, undefined],
    ['called with nothing', undefined, undefined]
  ])('when %s, gives %s', (_scenario, params, expected) => {
    expect(getRequestEmailAddress(params)).toBe(expected)
  })
})
