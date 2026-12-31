import joi from 'joi'
import {
  addressSchema,
  maxAddressLineLength,
  maxFullNameLength,
  maxPostcodeLength,
  requestToUseUserTypes,
  sanitizedText
} from '@defra/nrf-library'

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

const maxLengthMessage = (field, max = maxAddressLineLength) =>
  `${field} must be ${max} characters or fewer`

/**
 * A required address line, and the message when it is blank.
 * @typedef {object} RequiredLine
 * @property {string} key
 * @property {string} field
 * @property {string} requiredMessage
 */

/**
 * A required line of the address. Text that is only angle brackets is
 * empty once sanitised, so it gets the same message as a blank line.
 * @param {RequiredLine} params
 * @returns {import('joi').StringSchema}
 */
const requiredLine = ({ key, field, requiredMessage }) =>
  addressSchema.extract(key).messages({
    'string.empty': requiredMessage,
    'string.min': requiredMessage,
    'any.required': requiredMessage,
    'string.max': maxLengthMessage(field)
  })

/**
 * @param {{ key: string, field: string }} params
 * @returns {import('joi').StringSchema}
 */
const optionalLine = ({ key, field }) =>
  addressSchema.extract(key).messages({ 'string.max': maxLengthMessage(field) })

export default function formValidation() {
  return joi.object({
    formVariant: joi
      .string()
      .valid(...requestToUseUserTypes)
      .required()
      .messages({
        'any.required': formVariantErrorMessage,
        'any.only': formVariantErrorMessage
      }),
    fullName: sanitizedText(maxFullNameLength)
      .messages({
        'string.max': maxLengthMessage('Full name', maxFullNameLength)
      })
      .when('formVariant', {
        is: 'agent',
        then: joi.string().min(1).max(maxFullNameLength).required().messages({
          'string.empty': fullNameErrorMessage,
          'string.min': fullNameErrorMessage,
          'any.required': fullNameErrorMessage
        }),
        otherwise: joi.string().max(maxFullNameLength).allow('').optional()
      }),
    addressLine1: requiredLine({
      key: 'addressLine1',
      field: 'Address line 1',
      requiredMessage: addressLine1ErrorMessage
    }),
    addressLine2: optionalLine({
      key: 'addressLine2',
      field: 'Address line 2'
    }),
    townOrCity: requiredLine({
      key: 'townOrCity',
      field: 'Town or city',
      requiredMessage: townOrCityErrorMessage
    }),
    county: optionalLine({ key: 'county', field: 'County' }),
    postcode: addressSchema.extract('postcode').messages({
      'string.empty': postcodeErrorMessage,
      'any.required': postcodeErrorMessage,
      'postcode.format': postcodeFormatErrorMessage,
      'postcode.tooLong': `Postcode must be ${maxPostcodeLength} characters or fewer`
    })
  })
}
