import { getSignedInUser } from '../../common/helpers/get-signed-in-user.js'
import { normaliseEmail } from '../helpers/email-mismatch/index.js'
import { requestToUseSession } from '../helpers/request-to-use-session/index.js'
import { continueWithEmailValue } from './options.js'

/**
 * Saves the answer with the sign in values of the signed-in account, keeping
 * any already saved. Continuing is saved with the account's email address,
 * because that is the one the user accepted.
 * @param {import('@hapi/hapi').Request} request
 * @param {{ checkEmail: string }} payload - the validated payload
 * @returns {import('../../common/types/session.js').RequestToUseSessionData | null} the merged session data
 */
export const saveCheckEmail = (request, payload) =>
  requestToUseSession.save(request, {
    signin: {
      ...requestToUseSession.get(request)?.signin,
      checkEmail: payload.checkEmail,
      continuedWithEmail:
        payload.checkEmail === continueWithEmailValue
          ? normaliseEmail(getSignedInUser(request)?.email)
          : undefined
    }
  })
