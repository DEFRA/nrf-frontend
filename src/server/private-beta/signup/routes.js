import { createPostController } from '../../common/controllers/post-controller.js'
import { privateBetaController } from '../controller-get.js'
import {
  privateBetaSession,
  takeRedirectTo
} from '../helpers/private-beta-session/index.js'
import formValidation from './form-validation.js'
import getNextPage from './get-next-page.js'
import getViewModel from './get-view-model.js'
import { routePath } from './route-path.js'

// The folder the view is rendered from. It is not the URL's last segment,
// which the route path module sets for this page.
const pageFolder = 'signup'

export { routePath }

/**
 * @openapi
 * /private-beta-signup:
 *   get:
 *     tags:
 *       - PrivateBeta
 *     summary: Private beta access page
 *     description: Renders the page asking for the email address that gives access to the service during the private beta.
 *     responses:
 *       200:
 *         description: HTML form page
 *         content:
 *           text/html:
 *             schema:
 *               type: string
 *   post:
 *     tags:
 *       - PrivateBeta
 *     summary: Submit the email address
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *             properties:
 *               email:
 *                 type: string
 *                 description: Email address. Whitespace around it is trimmed; it must be 254 characters or fewer and contain no spaces.
 *                 example: name@example.com
 *     responses:
 *       303:
 *         description: Redirect to the page the user was sent to the access page from, or to the start page when they came straight to it, or back to the form on validation failure
 */
export default [
  {
    method: 'GET',
    path: routePath,
    ...privateBetaController({
      routeId: pageFolder,
      getViewModel,
      getSessionData: privateBetaSession.get
    })
  },
  {
    method: 'POST',
    path: routePath,
    ...createPostController({
      formValidation,
      getNextPage,
      saveToSession: takeRedirectTo
    })
  }
]
