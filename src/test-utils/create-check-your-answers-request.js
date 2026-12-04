import { createSessionRequest } from './create-session-request.js'
import { currentRelationshipId } from './fixtures/defra-id-org-claims.js'
import { accountFullName } from './fixtures/review-details-personas.js'

const checkYourAnswersPath = '/request-to-use/check-your-answers'

/**
 * A mock request for the request to use check your answers page, signed in as
 * the Defra ID relationship the fixtures' address was entered under, with an
 * account that has a name.
 * @param {object} [params]
 * @param {import('../server/common/types/session.js').RequestToUseSessionData | undefined} [params.requestToUse] - the request to use session data; omitted for no session
 * @param {import('@hapi/hapi').RequestQuery} [params.query] - the parsed request query
 * @param {Record<string, unknown>} [params.profile] - Defra ID profile values to override, e.g. the name claims
 * @returns {ReturnType<typeof createSessionRequest>}
 */
export const createCheckYourAnswersRequest = ({
  requestToUse,
  query = {},
  profile = {}
} = {}) =>
  createSessionRequest({
    session: { requestToUse },
    path: checkYourAnswersPath,
    query,
    auth: {
      credentials: {
        profile: { currentRelationshipId, name: accountFullName, ...profile }
      }
    }
  })
