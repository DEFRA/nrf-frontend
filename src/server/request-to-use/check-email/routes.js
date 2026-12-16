import { requestToUseController } from '../controller-get.js'
import getViewModel from './get-view-model.js'
import { checkEmailPostController } from './controller-post.js'
import formValidation from './form-validation.js'
import { redirectToFormWithValidationErrors } from '../../common/helpers/redirect-to-form-with-validation-errors.js'
import { redirectWhenEmailsMatch } from './redirect-when-emails-match.js'
import { routeId, routePath } from './route-path.js'

export { routePath }

const getController = requestToUseController({
  routeId,
  getViewModel
})

/**
 * @openapi
 * /request-to-use/check-email:
 *   get:
 *     tags:
 *       - RequestToUse
 *     summary: You have updated your email address page
 *     description: >
 *       Renders the question shown when the signed-in Defra ID account's email
 *       address differs from the one on the quote. The user must be signed in
 *       with Defra ID. A signed-in user whose email address matches the quote's,
 *       or whose profile has none, is sent on to the enter address page.
 *     responses:
 *       200:
 *         description: HTML form page
 *         content:
 *           text/html:
 *             schema:
 *               type: string
 *       302:
 *         description: Redirect to Defra ID sign-in if not authenticated, to the enter address page when the email addresses match, or to the start page without a review quote session
 *   post:
 *     tags:
 *       - RequestToUse
 *     summary: Submit whether to continue with the signed-in email address
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             type: object
 *             required:
 *               - checkEmail
 *             properties:
 *               checkEmail:
 *                 type: string
 *                 enum:
 *                   - continue
 *                   - different-email
 *               id_token_hint:
 *                 type: string
 *               post_logout_redirect_uri:
 *                 type: string
 *               state:
 *                 type: string
 *     responses:
 *       303:
 *         description: Redirect to the enter address page, or back to the form on validation failure. Signing in again with the Defra ID stub redirects to its end session endpoint with the sign-out fields in the query
 *       307:
 *         description: Signing in again signs the user out of the service, then redirects the form to the Defra ID end session endpoint, for the browser to post it there. Defra ID returns the user to the enter address page
 */
export default [
  {
    method: 'GET',
    path: routePath,
    rules: { requireAuth: true },
    options: { pre: [{ method: redirectWhenEmailsMatch }] },
    ...getController
  },
  {
    method: 'POST',
    path: routePath,
    rules: { requireAuth: true },
    options: {
      validate: {
        payload: formValidation(),
        failAction: redirectToFormWithValidationErrors
      },
      pre: [{ method: redirectWhenEmailsMatch }]
    },
    handler: checkEmailPostController.handler
  }
]
