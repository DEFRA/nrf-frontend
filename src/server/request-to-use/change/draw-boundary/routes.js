import { quoteController } from '../../../quote/controller-get.js'
import { createDrawBoundaryApiRoutes } from '../../../quote/draw-boundary/routes.js'
import { createSaveBoundaryHandler } from '../../../quote/draw-boundary/controller.js'
import { routePath as reviewQuoteDetailsPath } from '../../review-quote-details/route-path.js'
import { clearLevyWhenAnswerChanges } from '../../helpers/clear-levy-when-answer-changes/index.js'
import { routePath as changeExcludedAreaPath } from '../excluded-area/route-path.js'
import { routePath as changeNotInEdpPath } from '../not-in-edp/route-path.js'
import getViewModel from './get-view-model.js'
import { routePath } from './route-path.js'

export { routePath }
export const checkPath = '/request-to-use/change/draw-boundary/check'
export const savePath = '/request-to-use/change/draw-boundary/save'

/**
 * @openapi
 * /request-to-use/change/draw-boundary:
 *   get:
 *     tags:
 *       - RequestToUse
 *     summary: Change boundary by drawing page
 *     description: Renders the quote journey's draw boundary map to redraw the boundary from the review and amend your quote details page
 *     responses:
 *       200:
 *         description: HTML map page
 *         content:
 *           text/html:
 *             schema:
 *               type: string
 * /request-to-use/change/draw-boundary/check:
 *   post:
 *     tags:
 *       - RequestToUse
 *     summary: Validate drawn geometry
 *     description: Validates geometry drawn on the map against the backend boundary check
 *     responses:
 *       200:
 *         description: Checked geojson, also held in session for the save
 *       400:
 *         description: Validation failure with resolved error copy
 * /request-to-use/change/draw-boundary/save:
 *   post:
 *     tags:
 *       - RequestToUse
 *     summary: Save a drawn boundary
 *     description: Saves the boundary from the last successful check, held in session, to the quote session and redirects to the review and amend page, or to the eligibility outcome page. Any request body is ignored.
 *     responses:
 *       303:
 *         description: Redirect to the review and amend page, or to the excluded area or no EDP page, or back to the draw page when no checked boundary is held
 */
export default [
  {
    method: 'GET',
    path: routePath,
    ...quoteController({ routeId: 'draw-boundary', getViewModel })
  },
  ...createDrawBoundaryApiRoutes({
    checkPath,
    savePath,
    // A boundary that intersects an EDP saves and returns to the review page;
    // the ineligible outcomes drop out at their change aliases, like the other
    // dropout pages an answer change can reach.
    saveHandler: clearLevyWhenAnswerChanges({
      answer: 'boundaryGeojson',
      save: createSaveBoundaryHandler({
        drawBoundaryPath: routePath,
        successPath: reviewQuoteDetailsPath,
        excludedAreaPath: changeExcludedAreaPath,
        notInEdpPath: changeNotInEdpPath
      })
    })
  })
]
