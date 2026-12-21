import { enterPrivateBetaEmail } from './enter-private-beta-email.js'
import { uninvitedEmail } from './fixtures/private-beta.js'

/**
 * Enters refused email addresses on the private beta access page from one
 * client address, one after another. The backend's check of the invite list
 * must be stubbed to refuse them first.
 * @param {{ server: import('@hapi/hapi').Server, clientIp: string, count: number, email?: string }} params clientIp: the address the attempts come from, as a proxy forwards it; email: the address to enter, which is not on the invite list unless given
 * @returns {Promise<import('./submit-form.js').SubmitFormResult[]>} what each attempt answered
 */
export const refusePrivateBetaAttempts = async ({
  server,
  clientIp,
  count,
  email = uninvitedEmail
}) => {
  const attempts = []
  for (let attempt = 0; attempt < count; attempt++) {
    attempts.push(await enterPrivateBetaEmail({ server, email, clientIp }))
  }
  return attempts
}
