import { statusCodes } from '../../common/constants/status-codes.js'
import { CAPACITY_OUTCOMES } from '@defra/nrf-library'
import { checkCapacityInBackend } from '../../common/services/nrf-backend.js'
import { recalculateLevy } from '../../common/services/nrf-impact-assessor.js'
import { getBoundaryDropoutPath } from '../../quote/helpers/boundary-dropout/index.js'
import { getQuoteDataFromCache } from '../../quote/helpers/quote-session-cache/index.js'
import { routePath as acceptLevyPath } from '../accept-levy/route-path.js'
import { routePath as notEnoughCapacityPath } from '../not-enough-capacity/route-path.js'
import { toAmendment } from '../helpers/build-request-to-use-answers/index.js'
import { dropoutPageAliases } from '../helpers/change-answer/index.js'
import { requestToUseSession } from '../helpers/request-to-use-session/index.js'

/**
 * Whether the EDP has capacity left for the quote's units. Until the
 * amendment questions are answered every unit is checked; for an amendment
 * of a committed original whose boundary matched the current one, only the
 * units it adds.
 * @param {object} params
 * @param {import('@hapi/hapi').Request} params.request
 * @param {number} params.housingUnits
 * @param {number} params.edpId
 * @returns {Promise<boolean>}
 */
const hasEnoughCapacity = async ({ request, housingUnits, edpId }) => {
  const requestToUse = requestToUseSession.get(request) ?? {}
  const { originalNrlReference } = toAmendment(requestToUse)
  const outcome = await checkCapacityInBackend({
    housingUnits,
    originalNrlReference: requestToUse.originalBoundaryMatched
      ? originalNrlReference
      : undefined,
    edpId
  })
  return outcome !== CAPACITY_OUTCOMES.notEnoughCapacity
}

export const reviewQuoteDetailsPostController = {
  async handler(request, h) {
    const quoteData = getQuoteDataFromCache(request)

    // A boundary dropout saves the ineligible geojson so backing out keeps the
    // edit alive; continuing from the review page must show that dropout again
    // rather than price an ineligible quote. fromSummary links the dropout
    // back to this page instead of the boundary step.
    const dropoutPath = getBoundaryDropoutPath(quoteData)
    if (dropoutPath) {
      return h
        .redirect(`${dropoutPageAliases.get(dropoutPath)}?fromSummary=true`)
        .code(statusCodes.redirectAfterPost)
    }

    const housingUnits = quoteData?.housingUnits
    // A boundary can only lie in one EDP for now, so the first is the only one
    const edpId = quoteData?.boundaryGeojson?.intersectingEdps?.[0]?.edpId
    if (!(await hasEnoughCapacity({ request, housingUnits, edpId }))) {
      return h
        .redirect(notEnoughCapacityPath)
        .code(statusCodes.redirectAfterPost)
    }

    const levy = await recalculateLevy({
      edpId,
      units: housingUnits,
      requestDate: new Date().toISOString()
    })
    requestToUseSession.save(request, { levy, acceptLevy: undefined })

    return h.redirect(acceptLevyPath).code(statusCodes.redirectAfterPost)
  }
}
