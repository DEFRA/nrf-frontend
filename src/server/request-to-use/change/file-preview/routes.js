import joi from 'joi'
import { createFilePreviewHandlers } from '../../../quote/file-preview/controller.js'
import { routePath as changeUploadBoundaryPath } from '../upload-boundary/route-path.js'
import { routePath as reviewQuoteDetailsPath } from '../../review-quote-details/route-path.js'
import { routePath as changeExcludedAreaPath } from '../excluded-area/route-path.js'
import { routePath as changeNotInEdpPath } from '../not-in-edp/route-path.js'
import { clearLevyWhenAnswerChanges } from '../../helpers/clear-levy-when-answer-changes/index.js'
import getViewModel from './get-view-model.js'
import { routePath } from './route-path.js'

export { routePath }

const handlers = createFilePreviewHandlers({
  uploadBoundaryPath: changeUploadBoundaryPath,
  successPath: reviewQuoteDetailsPath,
  excludedAreaPath: changeExcludedAreaPath,
  notInEdpPath: changeNotInEdpPath,
  getViewModel
})

// The GET saves an ineligible boundary before redirecting to its dropout page,
// and the POST saves an eligible one
const handler = clearLevyWhenAnswerChanges({
  answer: 'boundaryGeojson',
  save: handlers.handler
})
const postHandler = clearLevyWhenAnswerChanges({
  answer: 'boundaryGeojson',
  save: handlers.postHandler
})

/**
 * @openapi
 * /request-to-use/change/file-preview:
 *   get:
 *     tags:
 *       - RequestToUse
 *     summary: Change boundary file preview page
 *     description: Renders the quote journey's uploaded boundary preview, with retry and draw-instead links pointing into the change alias
 *     responses:
 *       200:
 *         description: HTML preview page
 *         content:
 *           text/html:
 *             schema:
 *               type: string
 *   post:
 *     tags:
 *       - RequestToUse
 *     summary: Accept a changed boundary
 *     description: Saves the previewed boundary to the quote session and redirects to the review and amend page, or to the eligibility outcome page
 *     responses:
 *       303:
 *         description: Redirect to the review and amend page, or to the excluded area or no EDP page
 */
export default [
  {
    method: 'GET',
    path: routePath,
    handler
  },
  {
    method: 'POST',
    path: routePath,
    options: {
      // The Save-and-continue form posts no fields (the crumb plugin strips
      // csrfToken before validation), so the schema is an empty object.
      validate: {
        payload: joi.object({})
      }
    },
    handler: postHandler
  }
]
