import {
  clearAllSessionData,
  journeys,
  selectJourney
} from '../../../common/helpers/journey-session/index.js'
import { retrieveQuoteSession } from '../retrieve-quote-session/index.js'

/**
 * Starts a fresh session for the already committed dropout page: clears
 * everything the user had, selects the request to use journey and saves only
 * the NRL reference, which the page's heading shows. The quote answers are not
 * seeded, so the review and amend pages stay unreachable.
 * @param {object} params
 * @param {import('@hapi/hapi').Request} params.request
 * @param {string} params.reference - the committed quote's NRL reference
 */
export const startAlreadyCommittedSession = ({ request, reference }) => {
  clearAllSessionData(request)
  selectJourney({ request, journey: journeys.requestToUse })
  retrieveQuoteSession.save(request, { nrlReference: reference })
}
