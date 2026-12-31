import {
  originalCommitmentKeys,
  requestToUseSession
} from '../helpers/request-to-use-session/index.js'

/**
 * Saves the amendment answer. Answering no discards the original permission
 * answers, which no longer apply.
 * @param {import('@hapi/hapi').Request} request
 * @param {{ variation: string }} payload - the validated payload
 * @returns {import('../../common/types/session.js').RequestToUseSessionData | null} the merged session data
 */
export const saveVariation = (request, payload) =>
  requestToUseSession.save(request, payload, {
    discard:
      payload.variation === 'no'
        ? ['originalCommitted', ...originalCommitmentKeys]
        : []
  })
