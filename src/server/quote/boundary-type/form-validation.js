import joi from 'joi'
import { boundaryEntryTypeSchema } from '@defra/nrf-library'

const errorMessage = 'Select how you would like to show your red line boundary'

export default function formValidation() {
  return joi.object({
    boundaryEntryType: boundaryEntryTypeSchema.messages({
      'any.required': errorMessage,
      'any.only': errorMessage
    })
  })
}
