import { describe, it, expect } from 'vitest'
import formValidation from './form-validation.js'
import {
  otherSignedOutCallbackUrl,
  signOutCredentials,
  signedOutCallbackUrl
} from '../../../test-utils/fixtures/sign-out.js'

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

  describe('sign-out fields', () => {
    const signOutFields = {
      id_token_hint: signOutCredentials.idToken,
      post_logout_redirect_uri: signedOutCallbackUrl,
      state: signOutCredentials.signOutState
    }

    it('passes with the sign-out fields beside checkEmail', () => {
      const { error } = formValidation().validate({
        checkEmail: 'different-email',
        ...signOutFields
      })
      expect(error).toBeUndefined()
    })

    it("fails for a callback URL other than the service's", () => {
      const { error } = formValidation().validate({
        checkEmail: 'different-email',
        ...signOutFields,
        post_logout_redirect_uri: otherSignedOutCallbackUrl
      })
      expect(error.details[0].path).toEqual(['post_logout_redirect_uri'])
    })
  })
})
