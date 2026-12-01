import joi from 'joi'
import { planningTypeSchema } from '@defra/nrf-library'

const errorMessage = 'Select a planning application type'

export default function planningTypeValidation() {
  return joi.object({
    planningType: planningTypeSchema.messages({
      'any.required': errorMessage,
      'any.only': errorMessage
    })
  })
}
