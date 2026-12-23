import { requestToUseSession } from '../helpers/request-to-use-session/index.js'

/**
 * Saves the original committed answer. Answering no discards the original
 * NRL reference and the housing units on its commitment certificate, which no
 * longer apply.
 * @param {import('@hapi/hapi').Request} request
 * @param {{ originalCommitted: string }} payload - the validated payload
 * @returns {import('../../common/types/session.js').RequestToUseSessionData | null} the merged session data
 */
export const saveOriginalCommitted = (request, payload) =>
  requestToUseSession.save(request, {
    ...payload,
    ...(payload.originalCommitted === 'no' && {
      originalNrlReference: undefined,
      originalBoundaryMatched: undefined,
      originalHousingUnits: undefined
    })
  })
