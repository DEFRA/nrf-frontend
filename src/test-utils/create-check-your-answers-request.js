import { createSessionRequest } from './create-session-request.js'
import { currentRelationshipId } from './fixtures/defra-id-org-claims.js'
import { accountFullName } from './fixtures/review-details-personas.js'

const checkYourAnswersPath = '/request-to-use/check-your-answers'

/**
 * A mock request for the request to use check your answers page, signed in as
 * the Defra ID relationship the fixtures' address was entered under, with an
 * account that has a name.
 * @param {object} [params]
 * @param {object | undefined} [params.requestToUse] - the request to use session data; omitted for no session
 * @param {object} [params.query] - the parsed request query
 * @param {object} [params.profile] - Defra ID profile values to override, e.g. the name claims
 * @returns {object}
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
