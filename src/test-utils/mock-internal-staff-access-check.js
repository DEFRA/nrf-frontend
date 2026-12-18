import { http, HttpResponse } from 'msw'
import { config } from '../config/config.js'

/**
 * @param {import('msw/node').SetupServerApi} mswServer
 * @param {{ allowedEmails?: string[], status?: number }} [options]
 * @returns {Record<string, unknown>[]} the JSON bodies of the requests received
 */
export const mockInternalStaffAccessCheck = (
  mswServer,
  { allowedEmails = [], status = 200 } = {}
) => {
  const requests = []
  mswServer.use(
    http.post(
      `${config.get('backend').apiUrl}/internal-staff-access/check`,
      async ({ request }) => {
        const body = await request.json()
        requests.push(body)
        const hasAccess = allowedEmails.some(
          (email) => email.toLowerCase() === body.email.toLowerCase()
        )
        return HttpResponse.json({ hasAccess }, { status })
      }
    )
  )
  return requests
}
