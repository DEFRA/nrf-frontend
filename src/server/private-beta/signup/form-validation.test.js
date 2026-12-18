import { describe, it, expect } from 'vitest'
import formValidation from './form-validation.js'
import { fullQuote } from '../../../test-utils/fixtures/quote.js'
import { emailErrorMessages } from '../../../test-utils/fixtures/email-error-messages.js'
import { malformedEmail } from '../../../test-utils/fixtures/emails.js'

const validEmail = fullQuote.email.address

describe('private beta signup form validation', () => {
  describe('email', () => {
    it('passes for a valid email address', () => {
      const { error } = formValidation().validate({ email: validEmail })
      expect(error).toBeUndefined()
    })

    it('fails with the missing message when absent', () => {
      const { error } = formValidation().validate({})
      expect(error.details[0].message).toBe(emailErrorMessages.required)
    })

    it('fails with the format message for a malformed address', () => {
      const { error } = formValidation().validate({ email: malformedEmail })
      expect(error.details[0].message).toBe(emailErrorMessages.format)
    })
  })
})
