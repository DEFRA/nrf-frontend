import { http, HttpResponse } from 'msw'
import { config } from '../config/config.js'

/**
 * Stubs the backend's check of the private beta invite list. Registering it
 * again replaces the answer for the requests that follow.
 * @param {import('msw/node').SetupServerApi} mswServer
 * @param {{ invitedEmails?: string[], status?: number }} [options]
 * @returns {Record<string, unknown>[]} the JSON bodies of the requests received
 */
export const mockPrivateBetaUsersCheck = (
  mswServer,
  { invitedEmails = [], status = 200 } = {}
) => {
  const requests = []
  mswServer.use(
    http.post(
      `${config.get('backend').apiUrl}/private-beta-users/check`,
      async ({ request }) => {
        const body = await request.json()
        requests.push(body)
        const hasAccess = invitedEmails.some(
          (email) => email.toLowerCase() === body.email.toLowerCase()
        )
        return HttpResponse.json({ hasAccess }, { status })
      }
    )
  )
  return requests
}
