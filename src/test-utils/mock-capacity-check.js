import { http, HttpResponse } from 'msw'
import { config } from '../config/config.js'
import { CAPACITY_OUTCOMES } from '@defra/nrf-library'

/**
 * Stubs the backend's capacity check endpoint.
 * @param {object} params
 * @param {import('msw/node').SetupServerApi} params.mswServer
 * @param {import('../server/common/services/nrf-backend.js').CapacityOutcome} [params.outcome] - response outcome on success
 * @param {number} [params.status] - respond with this status instead of the outcome when not 200
 * @returns {import('../server/common/services/nrf-backend.js').CapacityCheckPayload[]} the request bodies received
 */
export const mockCapacityCheck = ({
  mswServer,
  outcome = CAPACITY_OUTCOMES.enoughCapacity,
  status = 200
}) => {
  const requests = []
  mswServer.use(
    http.post(
      `${config.get('backend').apiUrl}/capacity/check`,
      async ({ request }) => {
        requests.push(await request.json())
        return status === 200
          ? HttpResponse.json({ outcome })
          : HttpResponse.json({ message: 'error' }, { status })
      }
    )
  )
  return requests
}
