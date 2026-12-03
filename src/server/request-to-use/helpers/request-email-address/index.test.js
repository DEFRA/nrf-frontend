import { describe, expect, it } from 'vitest'
import { getRequestEmailAddress } from './index.js'
import { reviewQuoteSession } from '../../../../test-utils/fixtures/session.js'
import {
  defraIdAccountEmail,
  mockUser,
  mockUserWithoutEmail
} from '../../../../test-utils/fixtures/mock-user.js'

// The quote fixture was created with the mock user's email address
const quote = reviewQuoteSession.quote

describe('getRequestEmailAddress', () => {
  it.each([
    ['signed out', mockUser.email, { quote }],
    [
      'signed in with an email address different from the quote email',
      defraIdAccountEmail,
      { signedInUser: { email: defraIdAccountEmail }, quote }
    ],
    [
      'signed in with the same email address as the quote',
      mockUser.email,
      { signedInUser: { email: mockUser.email }, quote }
    ],
    [
      'signed in with no email address',
      undefined,
      { signedInUser: mockUserWithoutEmail, quote }
    ],
    ['signed out with no saved quote', undefined, { quote: null }],
    ['called with nothing', undefined, undefined]
  ])('when %s, gives %s', (_scenario, expected, params) => {
    expect(getRequestEmailAddress(params)).toBe(expected)
  })
})
