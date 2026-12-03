import { requestToUseSession } from '../helpers/request-to-use-session/index.js'

/**
 * Saves the answer with the sign in values of the signed-in account, keeping
 * any already saved.
 * @param {import('@hapi/hapi').Request} request
 * @param {{ checkEmail: string }} payload - the validated payload
 * @returns {object | null} the merged session data
 */
export const saveCheckEmail = (request, payload) =>
  requestToUseSession.save(request, {
    signin: {
      ...requestToUseSession.get(request)?.signin,
      checkEmail: payload.checkEmail
    }
  })
