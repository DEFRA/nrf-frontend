import { requestToUseController } from '../../controller-get.js'
import { routeId } from '../../not-enough-capacity/route-path.js'
import getViewModel from './get-view-model.js'
import { routePath } from './route-path.js'

export { routePath }

/**
 * @openapi
 * /request-to-use/change/not-enough-capacity:
 *   get:
 *     tags:
 *       - RequestToUse
 *     summary: Not enough capacity remaining page, reached from a change
 *     description: Renders the not enough capacity remaining page when a request to use submitted from the check your answers page asks for more housing units than the Environmental Delivery Plan has capacity remaining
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
    // The routeId is the not enough capacity remaining page's template dir:
    // this route renders that page itself under the change prefix.
    ...requestToUseController({
      routeId,
      getViewModel
    })
  }
]
