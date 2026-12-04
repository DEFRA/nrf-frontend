import { requestToUseController } from '../controller-get.js'
import { createPostController } from '../../common/controllers/post-controller.js'
import getViewModel from './get-view-model.js'
import formValidation from './form-validation.js'
import getNextPage from './get-next-page.js'
import { saveAcceptedLevy } from './save-to-session.js'
import { redirectWhenNoLevy } from '../helpers/redirect-when-no-levy/index.js'
import { routeId, routePath } from './route-path.js'

export { routePath }

/**
 * @openapi
 * /request-to-use/accept-levy:
 *   get:
 *     tags:
 *       - RequestToUse
 *     summary: Do you accept this nature restoration levy amount page
 *     description: Renders the recalculated levy amounts and asks whether the user accepts them
 *     responses:
 *       200:
 *         description: HTML form page
 *         content:
 *           text/html:
 *             schema:
 *               type: string
 *       302:
 *         description: Redirect to the review and amend page when no levy has been calculated
 *   post:
 *     tags:
 *       - RequestToUse
 *     summary: Submit whether you accept the nature restoration levy amount
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             type: object
 *             required:
 *               - acceptLevy
 *             properties:
 *               acceptLevy:
 *                 type: string
 *                 enum:
 *                   - 'yes'
 *                   - 'no'
 *     responses:
 *       303:
 *         description: Redirect to the next page on success, or back to the form on validation failure
 */
export default [
  {
    method: 'GET',
    path: routePath,
    options: { pre: [{ method: redirectWhenNoLevy }] },
    ...requestToUseController({
      routeId,
      getViewModel
    })
  },
  {
    method: 'POST',
    path: routePath,
    ...createPostController({
      formValidation,
      getNextPage,
      saveToSession: saveAcceptedLevy
    })
  }
]
