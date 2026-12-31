import { routePath as startPath } from '../../../manage/start-page/route-path.js'
import { routePath as reviewQuoteDetailsPath } from '../../review-quote-details/route-path.js'
import { routePath as acceptLevyPath } from '../../accept-levy/route-path.js'
import { routePath as variationPath } from '../../variation/route-path.js'
import { routePath as originalCommittedPath } from '../../original-committed/route-path.js'
import { routePath as originalReferencePath } from '../../original-reference/route-path.js'
import { routePath as deleteQuotePath } from '../../delete-quote/route-path.js'
import { routePath as defraAccountUserTypePath } from '../../defra-account-user-type/route-path.js'
import { routePath as defraAccountIndividualPath } from '../../defra-account-individual/route-path.js'
import { routePath as defraAccountOrganisationPath } from '../../defra-account-organisation/route-path.js'
import { routePath as defraAccountAgentPath } from '../../defra-account-agent/route-path.js'
import { routePath as checkEmailPath } from '../../check-email/route-path.js'
import { routePath as checkYourAnswersPath } from '../../check-your-answers/route-path.js'
import { routePath as confirmationPath } from '../../confirmation/route-path.js'
import { routePath as changeEnterAddressPath } from '../../change/enter-address/route-path.js'
import { routePath as changeAcceptLevyPath } from '../../change/accept-levy/route-path.js'
import { routePath as changeVariationPath } from '../../change/variation/route-path.js'
import { routePath as changeOriginalCommittedPath } from '../../change/original-committed/route-path.js'
import { routePath as changeOriginalReferencePath } from '../../change/original-reference/route-path.js'
import { routePath as changeOriginalReferenceNotMatchedPath } from '../../change/original-reference-not-matched/route-path.js'
import { routePath as changeOriginalBoundaryNotMatchedPath } from '../../change/original-boundary-not-matched/route-path.js'
import { routePath as changeDeleteQuotePath } from '../../change/delete-quote/route-path.js'
import { routePath as changeDeleteQuoteDetailsPath } from '../../change/delete-quote-details/route-path.js'
import { routePath as readThisPath } from '../../read-this/route-path.js'
import { routePath as originalReferenceNotMatchedPath } from '../../original-reference-not-matched/route-path.js'
import { routePath as originalBoundaryNotMatchedPath } from '../../original-boundary-not-matched/route-path.js'
import { routePath as notEnoughCapacityPath } from '../../not-enough-capacity/route-path.js'
import { routePath as useOriginalCommitmentPath } from '../../use-original-commitment/route-path.js'
import { routePath as changePlanningTypePath } from '../../change/planning-type/route-path.js'
import { routePath as changeConfirmHousingPath } from '../../change/confirm-housing/route-path.js'
import { routePath as changeUnitNumberPath } from '../../change/unit-number/route-path.js'
import { routePath as changeApplicationTypeNotAvailablePath } from '../../change/application-type-not-available/route-path.js'
import { routePath as changeNotHousingPath } from '../../change/not-housing/route-path.js'
import { routePath as changeBoundaryTypePath } from '../../change/boundary-type/route-path.js'
import { routePath as changeDrawBoundaryPath } from '../../change/draw-boundary/route-path.js'
import { routePath as changeUploadBoundaryPath } from '../../change/upload-boundary/route-path.js'
import { routePath as changeCheckingFilePath } from '../../change/checking-file/route-path.js'
import { routePath as changeFilePreviewPath } from '../../change/file-preview/route-path.js'
import { routePath as changeNotInEdpPath } from '../../change/not-in-edp/route-path.js'
import { routePath as changeExcludedAreaPath } from '../../change/excluded-area/route-path.js'
import { isQuoteDataComplete } from '../../../quote/helpers/quote-session-cache/index.js'
import { requestToUseSession } from '../request-to-use-session/index.js'

/**
 * @param {import('@hapi/hapi').Request} request
 * @returns {boolean} whether a request to use session exists
 */
const hasRequestToUseSession = (request) =>
  requestToUseSession.get(request) !== null

// The change pages reached from the review page's change links — and the
// dropout pages an ineligible change redirects to — need only the request to
// use session a magic link redemption sets: mid-edit the quote cache is
// legitimately incomplete, because choosing a different boundary entry type
// clears the saved boundary until a new one is drawn or uploaded. The pages
// that render the saved quote itself — the review page, the accept levy page
// continuing from it, the Defra account pages and the check email page
// following it — still need the complete quote.
const changePaths = new Set([
  changePlanningTypePath,
  changeConfirmHousingPath,
  changeUnitNumberPath,
  changeApplicationTypeNotAvailablePath,
  changeNotHousingPath,
  changeBoundaryTypePath,
  changeDrawBoundaryPath,
  changeUploadBoundaryPath,
  changeCheckingFilePath,
  changeFilePreviewPath,
  changeNotInEdpPath,
  changeExcludedAreaPath
])

const completeQuotePaths = new Set([
  reviewQuoteDetailsPath,
  acceptLevyPath,
  variationPath,
  originalCommittedPath,
  originalReferencePath,
  deleteQuotePath,
  defraAccountUserTypePath,
  defraAccountIndividualPath,
  defraAccountOrganisationPath,
  defraAccountAgentPath,
  checkEmailPath,
  originalReferenceNotMatchedPath,
  originalBoundaryNotMatchedPath,
  notEnoughCapacityPath,
  useOriginalCommitmentPath,
  checkYourAnswersPath,
  readThisPath,
  confirmationPath,
  changeEnterAddressPath,
  changeAcceptLevyPath,
  changeVariationPath,
  changeOriginalCommittedPath,
  changeOriginalReferencePath,
  changeOriginalReferenceNotMatchedPath,
  changeOriginalBoundaryNotMatchedPath,
  changeDeleteQuotePath,
  changeDeleteQuoteDetailsPath
])

/**
 * @param {import('@hapi/hapi').Request} request
 * @returns {boolean} whether this guarded page is requested without the session it needs
 */
const isMissingRequiredSession = (request) => {
  // HEAD requests are routed to GET routes but keep their own method, so they
  // must be guarded too or the page handler runs unguarded.
  if (request.method !== 'get' && request.method !== 'head') {
    return false
  }

  const isChangePage = changePaths.has(request.path)

  if (!isChangePage && !completeQuotePaths.has(request.path)) {
    return false
  }

  return (
    !hasRequestToUseSession(request) ||
    (!isChangePage && !isQuoteDataComplete(request))
  )
}

/** @type {import('@hapi/hapi').Lifecycle.Method} */
export const checkForValidReviewQuoteSession = (request, h) =>
  isMissingRequiredSession(request)
    ? h.redirect(startPath).takeover()
    : h.continue
