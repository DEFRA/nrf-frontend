import joi from 'joi'

const maxTextLength = 255
const maxPostcodeLength = 8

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

// "Alphanumeric" as the story means it: letters and digits both, in any order
const hasLettersAndDigits = (value) =>
  /[A-Z]/.test(value) && /[0-9]/.test(value)

/**
 * Normalises the postcode as typed and checks it in the same rule: once a
 * rule fails, Joi runs the next rule on the value as typed, and the server
 * shows every failed rule as its own error summary link.
 * @param {string} value - the trimmed postcode as typed
 * @param {import('joi').CustomHelpers<string>} helpers
 * @returns {string | import('joi').ErrorReport} the normalised postcode
 */
const postcodeValidator = (value, helpers) => {
  // Accept postcodes in any format: strip punctuation, collapse
  // whitespace runs and uppercase. Keep a space only when it sits
  // between the two postcode parts (before the final three
  // characters); strip every other space. Never add or move one.
  const postcode = value
    .replace(/[^a-zA-Z0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .toUpperCase()
    .replace(/ (?![A-Z0-9]{3}$)/g, '')

  if (!hasLettersAndDigits(postcode)) {
    return helpers.error('postcode.format')
  }

  return postcode.length > maxPostcodeLength
    ? helpers.error('postcode.tooLong')
    : postcode
}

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
    fullName: joi
      .string()
      .trim()
      .max(maxTextLength)
      .messages({ 'string.max': maxLengthMessage('Full name') })
      .when('formVariant', {
        is: 'agent',
        then: joi.string().required().messages({
          'string.empty': fullNameErrorMessage,
          'any.required': fullNameErrorMessage
        }),
        otherwise: joi.string().allow('').optional()
      }),
    addressLine1: joi
      .string()
      .trim()
      .max(maxTextLength)
      .required()
      .messages({
        'string.empty': addressLine1ErrorMessage,
        'any.required': addressLine1ErrorMessage,
        'string.max': maxLengthMessage('Address line 1')
      }),
    addressLine2: joi
      .string()
      .trim()
      .max(maxTextLength)
      .allow('')
      .optional()
      .messages({ 'string.max': maxLengthMessage('Address line 2') }),
    townOrCity: joi
      .string()
      .trim()
      .max(maxTextLength)
      .required()
      .messages({
        'string.empty': townOrCityErrorMessage,
        'any.required': townOrCityErrorMessage,
        'string.max': maxLengthMessage('Town or city')
      }),
    county: joi
      .string()
      .trim()
      .max(maxTextLength)
      .allow('')
      .optional()
      .messages({ 'string.max': maxLengthMessage('County') }),
    postcode: joi
      .string()
      .trim()
      .custom(postcodeValidator)
      .required()
      .messages({
        'string.empty': postcodeErrorMessage,
        'any.required': postcodeErrorMessage,
        'postcode.format': postcodeFormatErrorMessage,
        'postcode.tooLong': `Postcode must be ${maxPostcodeLength} characters or fewer`
      })
  })
}
