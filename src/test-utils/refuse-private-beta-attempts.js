import { enterPrivateBetaEmail } from './enter-private-beta-email.js'
import { uninvitedEmail } from './fixtures/private-beta.js'

/**
 * How many attempts to make, and from where.
 * @typedef {object} RefusedAttempts
 * @property {import('@hapi/hapi').Server} server
 * @property {string} clientIp
 * @property {number} count
 * @property {string} [email]
 */

/**
 * Enters refused email addresses on the private beta access page from one
 * client address, one after another. The backend's check of the invite list
 * must be stubbed to refuse them first.
 * @param {RefusedAttempts} params clientIp: the address the attempts come from, as a proxy forwards it; email: the address to enter, which is not on the invite list unless given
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
