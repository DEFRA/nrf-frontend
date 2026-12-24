import { boundaryGeojsonSchema } from '@defra/nrf-library'

import { checkBoundaryGeometry } from '../../common/services/boundary.js'
import { getBoundaryErrorMessage } from '../../common/constants/boundary-error-messages.js'
import { statusCodes } from '../../common/constants/status-codes.js'
import { createLogger } from '../../common/helpers/logging/logger.js'
import { routePath as notInEdpPath } from '../not-in-edp/route-path.js'
import { routePath as emailPath } from '../email/route-path.js'
import { routePath as excludedAreaPath } from '../excluded-area/route-path.js'
import { routePath as checkYourAnswersPath } from '../check-your-answers/route-path.js'
import { routePath as drawBoundaryPath } from './route-path.js'
import { saveQuoteDataToCache } from '../helpers/quote-session-cache/index.js'
import {
  appendChangeParam,
  isChangeMode
} from '../helpers/change-mode/index.js'

const logger = createLogger()

// The latest successful check of a drawn boundary, kept server-side so the
// save step stores what the boundary check returned, never a copy posted back
// by the browser.
export const DRAWN_BOUNDARY_SESSION_KEY = 'drawnBoundaryGeojson'

export async function checkBoundaryHandler(request, h) {
  const { geometry } = request.payload

  request.yar.clear(DRAWN_BOUNDARY_SESSION_KEY)
  const result = await checkBoundaryGeometry(geometry)

  if (result.failureReason) {
    logger.error(
      { failureReason: result.failureReason },
      'draw-boundary check failed'
    )
    const response = {
      error: getBoundaryErrorMessage(result.failureReason),
      failureReason: result.failureReason
    }
    if (result.geojson) {
      response.geojson = result.geojson
    }
    const statusCode = result.statusCode ?? statusCodes.badRequest
    return h.response(response).code(statusCode)
  }

  if (!result.geojson || typeof result.geojson !== 'object') {
    logger.error(
      { geojson: result.geojson, sentGeometry: geometry },
      'draw-boundary: check boundary response is not an object and will fail POST /quotes validation'
    )
  }

  request.yar.set(DRAWN_BOUNDARY_SESSION_KEY, result.geojson)
  return h.response(result.geojson)
}

/**
 * The boundary check result held from the last successful check, or undefined
 * when there is none or it is not a complete boundary check.
 * @param {import('@hapi/hapi').Request} request - the incoming request
 * @returns {import('../../common/types/boundary.js').BoundaryCheck | undefined} the checked boundary
 */
function getCheckedDrawnBoundary(request) {
  const checked = request.yar.get(DRAWN_BOUNDARY_SESSION_KEY)
  if (!checked) {
    return undefined
  }
  const { error } = boundaryGeojsonSchema.validate(checked)
  if (error) {
    logger.error(
      error,
      `draw-boundary: the checked boundary in session is not a valid boundary check: ${error.message}`
    )
    return undefined
  }
  return checked
}

/**
 * Copies the checked boundary into the quote cache and clears it from the
 * check's session key, so it is saved once per check.
 * @param {import('@hapi/hapi').Request} request - the incoming request
 * @param {import('../../common/types/boundary.js').BoundaryCheck} checkedBoundary - the checked boundary
 * @returns {void}
 */
function saveCheckedBoundaryToQuote(request, checkedBoundary) {
  const {
    intersectingEdps,
    intersectingExcludedAreas,
    boundaryGeometryWgs84,
    boundaryMetadata,
    boundaryGeometryOriginal
  } = checkedBoundary

  // Explicitly clear boundaryFilename — drawn boundaries never have one, but
  // saveQuoteDataToCache only merges keys it's given, so a filename left
  // over from a previously abandoned upload would otherwise stick around.
  saveQuoteDataToCache(request, {
    boundaryGeojson: {
      boundaryGeometryWgs84,
      boundaryMetadata,
      boundaryGeometryOriginal,
      intersectingEdps,
      intersectingExcludedAreas
    },
    boundaryFilename: null
  })
  request.yar.clear(DRAWN_BOUNDARY_SESSION_KEY)

  logger.info(
    { event: { action: 'draw-boundary-save' } },
    `draw-boundary boundary saved to quote cache - intersectsEdp: ${intersectingEdps.length > 0}, intersectsExcludedArea: ${intersectingExcludedAreas.length > 0}`
  )
}

/**
 * Where a saved boundary leads. Excluded-area takes precedence: when the
 * boundary overlaps an EDP exclusion zone it is ineligible for the EDP, so the
 * user must use the Habitat Regulations instead. The impact assessor still
 * populates intersectingEdps in this case (the exclusion zones sit inside the
 * EDP), so this check must come first. The dropout redirects carry
 * change=true so their back links keep the edit alive.
 * @param {object} params
 * @param {import('../../common/types/boundary.js').BoundaryCheck} params.checkedBoundary - the saved boundary
 * @param {Record<string, string>} params.query - the save request's query
 * @param {string} params.successPath - where a boundary in an EDP continues to outside change mode
 * @param {string} params.excludedAreaPath - the excluded area dropout
 * @param {string} params.notInEdpPath - the not in an EDP dropout
 * @returns {string} the path to redirect to
 */
function savedBoundaryOutcomePath({
  checkedBoundary,
  query,
  successPath,
  excludedAreaPath: dropoutExcludedAreaPath,
  notInEdpPath: dropoutNotInEdpPath
}) {
  if (checkedBoundary.intersectingExcludedAreas.length > 0) {
    return appendChangeParam(dropoutExcludedAreaPath, query)
  }
  if (checkedBoundary.intersectingEdps.length > 0) {
    return isChangeMode(query) ? checkYourAnswersPath : successPath
  }
  return appendChangeParam(dropoutNotInEdpPath, query)
}

/**
 * Builds the save handler for a drawn boundary. It saves the result of the
 * last successful boundary check, held in session, so the browser only
 * confirms the save. The targets are parameters
 * because the request to use change alias returns to the review and amend
 * page instead of asking for the email again, and serves the dropout pages at
 * its own change aliases; in change mode the quote journey returns to
 * check-your-answers, where the email is already captured.
 * @param {object} [params]
 * @param {string} [params.drawBoundaryPath=drawBoundaryPath] - the draw page
 *   to return to when there is no checked boundary to save
 * @param {string} [params.successPath=emailPath] - where a boundary that
 *   intersects an EDP continues to outside change mode
 * @param {string} [params.excludedAreaPath=excludedAreaPath] - where a boundary
 *   in an EDP exclusion zone drops out to
 * @param {string} [params.notInEdpPath=notInEdpPath] - where a boundary outside
 *   every EDP drops out to
 * @returns {import('@hapi/hapi').Lifecycle.Method} the save handler
 */
export const createSaveBoundaryHandler = ({
  drawBoundaryPath: retryDrawBoundaryPath = drawBoundaryPath,
  successPath = emailPath,
  excludedAreaPath: dropoutExcludedAreaPath = excludedAreaPath,
  notInEdpPath: dropoutNotInEdpPath = notInEdpPath
} = {}) =>
  function saveBoundary(request, h) {
    const checkedBoundary = getCheckedDrawnBoundary(request)
    if (!checkedBoundary) {
      return h
        .redirect(appendChangeParam(retryDrawBoundaryPath, request.query))
        .code(statusCodes.redirectAfterPost)
    }

    saveCheckedBoundaryToQuote(request, checkedBoundary)

    return h
      .redirect(
        savedBoundaryOutcomePath({
          checkedBoundary,
          query: request.query,
          successPath,
          excludedAreaPath: dropoutExcludedAreaPath,
          notInEdpPath: dropoutNotInEdpPath
        })
      )
      .code(statusCodes.redirectAfterPost)
  }

export const saveBoundaryHandler = createSaveBoundaryHandler()
