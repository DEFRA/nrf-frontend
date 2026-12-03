import { requestToUseController } from '../controller-get.js'
import getViewModel from './get-view-model.js'
import { routeId, routePath } from './route-path.js'

export { routePath }

/**
 * @openapi
 * /request-to-use/not-enough-capacity:
 *   get:
 *     tags:
 *       - RequestToUse
 *     summary: Not enough capacity remaining page
 *     description: Renders the dropout page shown when a request to use asks for more housing units than the Environmental Delivery Plan has capacity remaining. The Back link returns to the review and amend page, or to the check your answers page when the request carries the change flag
 *     responses:
 *       200:
 *         description: HTML dropout page
 *         content:
 *           text/html:
 *             schema:
 *               type: string
 *       302:
 *         description: Redirects to the start page when the session is not valid
 */
export default [
  {
    method: 'GET',
    path: routePath,
    ...requestToUseController({
      routeId,
      getViewModel
    })
  }
]
