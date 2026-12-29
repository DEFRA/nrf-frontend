// The outcome the backend sends when it refuses a commitment certificate
export const notEnoughCapacityOutcome = 'not_enough_capacity'

// The 422 body of the backend's PATCH /quotes/{reference}/commitment-certificate
export const notEnoughCapacityResponse = {
  statusCode: 422,
  error: 'Unprocessable Entity',
  message: 'Unprocessable Entity',
  outcome: notEnoughCapacityOutcome
}
