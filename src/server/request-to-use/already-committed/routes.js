import { requestToUseController } from '../controller-get.js'
import getViewModel from './get-view-model.js'
import { routePath } from './route-path.js'

const routeId = 'already-committed'

export { routePath }

/**
 * @openapi
 * /request-to-use/already-committed:
 *   get:
 *     tags:
 *       - RequestToUse
 *     summary: NRL reference has already been used for a previous commitment page
 *     description: Renders the dropout page shown when the NRL reference entered has already been used for a commitment
 *     responses:
 *       200:
 *         description: HTML dropout page
 *         content:
 *           text/html:
 *             schema:
 *               type: string
 */
export default [
  {
    method: 'GET',
    path: routePath,
    ...requestToUseController({ routeId, getViewModel })
  }
]
