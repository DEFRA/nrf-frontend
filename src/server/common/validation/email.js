import { emailSchema, maxEmailLength } from '@defra/nrf-library'

export const emailErrorMessages = {
  required: 'Enter your email address',
  format: 'Enter an email address in the correct format, like name@example.com',
  maxLength: `Email address must be ${maxEmailLength} characters or less`,
  spaces: 'Email address must not contain spaces'
}

/**
 * An email address form field: the email rules nrf-backend applies too, with
 * the frontend's messages.
 * @returns {import('joi').StringSchema}
 */
export const emailField = () =>
  emailSchema.messages({
    'string.empty': emailErrorMessages.required,
    'any.required': emailErrorMessages.required,
    'string.pattern.base': emailErrorMessages.spaces,
    'string.email': emailErrorMessages.format,
    'string.max': emailErrorMessages.maxLength
  })
