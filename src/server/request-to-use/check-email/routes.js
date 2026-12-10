import { requestToUseController } from '../controller-get.js'
import { createPostController } from '../../common/controllers/post-controller.js'
import getViewModel from './get-view-model.js'
import formValidation from './form-validation.js'
import getNextPage from './get-next-page.js'
import { saveCheckEmail } from './save-to-session.js'
import { redirectWhenEmailsMatch } from './redirect-when-emails-match.js'
import { routeId, routePath } from './route-path.js'

export { routePath }

const getController = requestToUseController({
  routeId,
  getViewModel
})
const postController = createPostController({
  formValidation,
  getNextPage,
  saveToSession: saveCheckEmail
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
 *     responses:
 *       303:
 *         description: Redirect to the enter address page, to sign out and then back to the enter address page, or back to the form on validation failure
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
      ...postController.options,
      pre: [{ method: redirectWhenEmailsMatch }]
    },
    handler: postController.handler
  }
]
