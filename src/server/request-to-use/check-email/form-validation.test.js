import { describe, it, expect } from 'vitest'
import formValidation from './form-validation.js'

const errorMessage = 'Select if you want to continue with this email address'

describe('check email form validation', () => {
  describe('checkEmail', () => {
    it.each(['continue', 'different-email'])('passes for "%s"', (value) => {
      const { error } = formValidation().validate({ checkEmail: value })
      expect(error).toBeUndefined()
    })

    it('fails when absent', () => {
      const { error } = formValidation().validate({})
      expect(error.details[0].message).toBe(errorMessage)
    })

    it('fails for an unrecognised value', () => {
      const { error } = formValidation().validate({ checkEmail: 'maybe' })
      expect(error.details[0].message).toBe(errorMessage)
    })
  })
})
