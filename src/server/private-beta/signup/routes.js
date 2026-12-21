import { redirectToFormWithValidationErrors } from '../../common/helpers/redirect-to-form-with-validation-errors.js'
import { privateBetaController } from '../controller-get.js'
import { privateBetaRateLimitPre } from '../helpers/private-beta-rate-limit/index.js'
import { privateBetaSession } from '../helpers/private-beta-session/index.js'
import { privateBetaSignupPostController } from './controller-post.js'
import formValidation from './form-validation.js'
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
 *     description: >
 *       Asks the backend whether the email address is on the private beta invite list, whatever its case.
 *       An invited address gives this browser access for a period that every request restarts.
 *       Each refused attempt from an IP address is counted in Redis: once the address is over the limit,
 *       its next attempts get a 429 until the window has passed.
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
 *         description: Redirect to the page the user was sent to the access page from, or to the start page when they came straight to it. Back to the form when the address is not invited or fails validation.
 *       429:
 *         description: The error page, with a Retry-After header, when the IP address has made too many refused attempts in the window.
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
    options: {
      pre: [privateBetaRateLimitPre],
      validate: {
        payload: formValidation(),
        failAction: redirectToFormWithValidationErrors
      }
    },
    ...privateBetaSignupPostController
  }
]
