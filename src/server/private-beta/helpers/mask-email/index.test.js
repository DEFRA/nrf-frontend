import { malformedEmail } from '../../../../test-utils/fixtures/emails.js'
import {
  invitedEmail,
  maskedInvitedEmail,
  maskedUninvitedEmail,
  uninvitedEmail
} from '../../../../test-utils/fixtures/private-beta.js'
import { maskEmail } from './index.js'

describe('maskEmail', () => {
  it.each([
    ['an invited email address', invitedEmail, maskedInvitedEmail],
    ['another email address', uninvitedEmail, maskedUninvitedEmail],
    [
      'an address with a tag before the @ sign',
      'name+tag@example.com',
      'n***@example.com'
    ],
    [
      'an address whose local part is one character',
      'a@example.com',
      'a***@example.com'
    ]
  ])(
    'keeps the first character and the domain of %s',
    (_title, email, expected) => {
      expect(maskEmail(email)).toBe(expected)
    }
  )

  it('masks a value that has no @ sign', () => {
    expect(maskEmail(malformedEmail)).toBe('n***')
  })
})
