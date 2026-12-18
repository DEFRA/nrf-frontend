import joi from 'joi'
import { continueWithEmailValue, signInAgainValue } from './options.js'
import { signOutFormFieldKeys } from '../../auth/sign-out-form.js'

const errorMessage = 'Select if you want to continue with this email address'

export default function formValidation() {
  return joi.object({
    checkEmail: joi
      .string()
      .valid(continueWithEmailValue, signInAgainValue)
      .required()
      .messages({
        'any.required': errorMessage,
        'any.only': errorMessage
      }),
    ...signOutFormFieldKeys()
  })
}
