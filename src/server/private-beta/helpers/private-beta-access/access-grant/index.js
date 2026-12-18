import { randomUUID } from 'node:crypto'
import joi from 'joi'

export const ACCESS_COOKIE_NAME = 'private-beta-access'

/**
 * The private beta access a browser holds.
 * @typedef {object} PrivateBetaAccess
 * @property {string} id the cache key, which is also the access cookie's value
 * @property {string} email the invited email address that was entered
 */

// A required string, so that a browser with no cookie is turned away before the cache is asked
const accessIdSchema = joi.string().guid().required()

/**
 * Reads the access this browser was given.
 * @param {import('@hapi/hapi').Request} request
 * @returns {Promise<PrivateBetaAccess | null>} null when the browser has none, or it has run out
 */
export const getAccess = async (request) => {
  const id = request.state?.[ACCESS_COOKIE_NAME]
  if (accessIdSchema.validate(id).error) {
    return null
  }

  const access = await request.server.app.privateBetaAccessCache.get(id)
  return access?.email ? { id, email: access.email } : null
}

/**
 * Gives this browser access for an invited email address. The id is new each
 * time, so access that was ended earlier cannot be used again.
 * @param {{ request: import('@hapi/hapi').Request, email: string }} params
 * @returns {Promise<string>} the value of the access cookie to set
 */
export const grantAccess = async ({ request, email }) => {
  const id = randomUUID()
  await request.server.app.privateBetaAccessCache.set(id, { email })
  return id
}

/**
 * Restarts the period that access lasts for.
 * @param {{ request: import('@hapi/hapi').Request, access: PrivateBetaAccess }} params
 * @returns {Promise<void>}
 */
export const extendAccess = ({ request, access }) =>
  request.server.app.privateBetaAccessCache.set(access.id, {
    email: access.email
  })

/**
 * Ends the access early, when the email address is no longer invited.
 * @param {{ request: import('@hapi/hapi').Request, access: PrivateBetaAccess }} params
 * @returns {Promise<void>}
 */
export const revokeAccess = ({ request, access }) =>
  request.server.app.privateBetaAccessCache.drop(access.id)
