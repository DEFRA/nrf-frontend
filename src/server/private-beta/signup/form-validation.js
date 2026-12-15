import joi from 'joi'
import { emailField } from '../../common/validation/email.js'

export default function formValidation() {
  return joi
    .object({
      email: emailField()
    })
    .prefs({ abortEarly: true })
}
