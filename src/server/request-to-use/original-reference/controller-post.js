import { compareQuoteBoundariesInBackend } from '../../common/services/nrf-backend.js'
import { statusCodes } from '../../common/constants/status-codes.js'
import { saveOriginalReference } from '../helpers/request-to-use-session/index.js'
import { getQuoteDataFromCache } from '../../quote/helpers/quote-session-cache/index.js'
import { routePath as startPath } from '../../manage/start-page/route-path.js'
import { routePath as originalReferenceNotMatchedPath } from '../original-reference-not-matched/route-path.js'
import { routePath as originalBoundaryNotMatchedPath } from '../original-boundary-not-matched/route-path.js'
import { routePath as useOriginalCommitmentPagePath } from '../use-original-commitment/route-path.js'
import getNextPage from './get-next-page.js'

/**
 * @typedef {object} OriginalReferenceRedirects
 * @property {(sessionData: import('../../common/types/session.js').RequestToUseSessionData) => string} nextPageAfterMatch - where a matching reference continues to when the original certificate does not cover the quote's housing units
 * @property {string} referenceNotMatchedPath - where an unknown reference goes
 * @property {string} boundaryNotMatchedPath - where a reference with a different boundary goes
 * @property {string} useOriginalCommitmentPath - where a matching reference goes when the original certificate covers all the quote's housing units
 * @property {typeof saveOriginalReference} saveToSession - saves the reference, whether its boundary matched and the housing units on its certificate
 */

/**
 * @param {object} params
 * @param {import('../../common/services/nrf-backend.js').QuoteComparison} params.comparison
 * @param {import('../../common/types/session.js').RequestToUseSessionData} params.sessionData - the saved request to use session data
 * @param {OriginalReferenceRedirects} params.redirects
 * @returns {string} path of the page to redirect to
 */
const getRedirectPath = ({
  comparison,
  sessionData,
  redirects: {
    nextPageAfterMatch,
    referenceNotMatchedPath,
    boundaryNotMatchedPath,
    useOriginalCommitmentPath
  }
}) => {
  const { originalFound, boundariesMatch, originalCoversUnits } = comparison

  if (!originalFound) {
    return referenceNotMatchedPath
  }
  if (!boundariesMatch) {
    return boundaryNotMatchedPath
  }
  return originalCoversUnits === true
    ? useOriginalCommitmentPath
    : nextPageAfterMatch(sessionData)
}

/**
 * @param {Partial<OriginalReferenceRedirects>} [redirects] - overrides for the journey's own pages
 * @returns {{ handler: import('@hapi/hapi').Lifecycle.Method }} the POST controller
 */
export const createOriginalReferencePostController = ({
  nextPageAfterMatch = getNextPage,
  referenceNotMatchedPath = originalReferenceNotMatchedPath,
  boundaryNotMatchedPath = originalBoundaryNotMatchedPath,
  useOriginalCommitmentPath = useOriginalCommitmentPagePath,
  saveToSession = saveOriginalReference
} = {}) => ({
  async handler(request, h) {
    const quoteData = getQuoteDataFromCache(request)
    const currentBoundaryGeoJson =
      quoteData?.boundaryGeojson?.boundaryGeometryWgs84

    if (!currentBoundaryGeoJson) {
      return h.redirect(startPath).code(statusCodes.redirectAfterPost)
    }

    const { originalReference } = request.payload
    const comparison = await compareQuoteBoundariesInBackend({
      originalReference,
      currentBoundaryGeoJson,
      currentHousingUnits: quoteData?.housingUnits ?? undefined
    })

    // The reference is kept even when it does not match, for the not matched
    // pages to show; boundaryMatched stops it being used for the capacity
    // check or the submitted answers
    const boundaryMatched =
      comparison.originalFound === true && comparison.boundariesMatch === true
    const sessionData = saveToSession(request, {
      originalReference,
      boundaryMatched,
      // The units on the original certificate are shown only once the
      // boundary has matched, so they are not kept before then
      originalHousingUnits: boundaryMatched
        ? comparison.originalHousingUnits
        : undefined
    })

    return h
      .redirect(
        getRedirectPath({
          comparison,
          sessionData,
          redirects: {
            nextPageAfterMatch,
            referenceNotMatchedPath,
            boundaryNotMatchedPath,
            useOriginalCommitmentPath
          }
        })
      )
      .code(statusCodes.redirectAfterPost)
  }
})

export const originalReferencePostController =
  createOriginalReferencePostController()
