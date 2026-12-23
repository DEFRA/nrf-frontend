import { requestToUseController } from '../controller-get.js'
import getViewModel from './get-view-model.js'
import { routeId, routePath } from './route-path.js'

export { routePath }

/**
 * @openapi
 * /request-to-use/use-original-commitment:
 *   get:
 *     tags:
 *       - RequestToUse
 *     summary: You can use your original commitment certificate page
 *     description: Renders the dropout page shown in place of a second commitment certificate, because the original one already covers the planning application's housing units. The Back link returns to the enter the NRL reference for the original planning permission page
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
