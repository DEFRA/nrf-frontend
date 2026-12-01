import joi from 'joi'
import {
  maxPostcodeLength,
  postcodeSchema,
  sanitizedText
} from '@defra/nrf-library'

const maxTextLength = 255

const fullNameErrorMessage = 'Enter the full name'
const addressLine1ErrorMessage =
  'Enter address line 1, typically the building and street'
const townOrCityErrorMessage = 'Enter town or city'
const postcodeErrorMessage = 'Enter postcode'
const postcodeFormatErrorMessage = 'Enter a full UK postcode'

// The variant is a hidden input set by the server when the form is rendered,
// so it only fails validation when the payload has been tampered with or is
// from a stale render (the POST route bounces those back to a fresh form).
const formVariantErrorMessage = 'Enter the details for the request to use'

const maxLengthMessage = (field) =>
  `${field} must be ${maxTextLength} characters or fewer`

/**
 * A required line of the address. Text that is only angle brackets is
 * empty once sanitised, so it gets the same message as a blank line.
 * @param {{ field: string, requiredMessage: string }} params
 * @returns {import('joi').StringSchema}
 */
const requiredText = ({ field, requiredMessage }) =>
  sanitizedText(maxTextLength)
    .min(1)
    .required()
    .messages({
      'string.empty': requiredMessage,
      'string.min': requiredMessage,
      'any.required': requiredMessage,
      'string.max': maxLengthMessage(field)
    })

/**
 * @param {string} field
 * @returns {import('joi').StringSchema}
 */
const optionalText = (field) =>
  sanitizedText(maxTextLength)
    .allow('')
    .optional()
    .messages({ 'string.max': maxLengthMessage(field) })

export default function formValidation() {
  return joi.object({
    formVariant: joi
      .string()
      .valid('individual', 'employee', 'agent')
      .required()
      .messages({
        'any.required': formVariantErrorMessage,
        'any.only': formVariantErrorMessage
      }),
    fullName: sanitizedText(maxTextLength)
      .messages({ 'string.max': maxLengthMessage('Full name') })
      .when('formVariant', {
        is: 'agent',
        then: joi.string().min(1).required().messages({
          'string.empty': fullNameErrorMessage,
          'string.min': fullNameErrorMessage,
          'any.required': fullNameErrorMessage
        }),
        otherwise: joi.string().allow('').optional()
      }),
    addressLine1: requiredText({
      field: 'Address line 1',
      requiredMessage: addressLine1ErrorMessage
    }),
    addressLine2: optionalText('Address line 2'),
    townOrCity: requiredText({
      field: 'Town or city',
      requiredMessage: townOrCityErrorMessage
    }),
    county: optionalText('County'),
    postcode: postcodeSchema.messages({
      'string.empty': postcodeErrorMessage,
      'any.required': postcodeErrorMessage,
      'postcode.format': postcodeFormatErrorMessage,
      'postcode.tooLong': `Postcode must be ${maxPostcodeLength} characters or fewer`
    })
  })
}
