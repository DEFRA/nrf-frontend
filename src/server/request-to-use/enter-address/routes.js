import { requestToUseController } from '../controller-get.js'
import { createPostController } from '../../common/controllers/post-controller.js'
import { saveEnterAddress } from '../helpers/request-to-use-session/index.js'
import getViewModel from './get-view-model.js'
import formValidation from './form-validation.js'
import getNextPage from './get-next-page.js'
import { redirectWhenFormVariantMismatch } from './redirect-when-form-variant-mismatch.js'
import { redirectWhenEmailDiffers } from './redirect-when-email-differs.js'
import { routeId, routePath } from './route-path.js'

export { routePath }

const postController = createPostController({
  formValidation,
  getNextPage,
  saveToSession: saveEnterAddress
})

/**
 * @openapi
 * /request-to-use/enter-address:
 *   get:
 *     tags:
 *       - RequestToUse
 *     summary: Enter address page
 *     description: Renders the Enter address page in one of three variants (developer details, individual address or organisation address) chosen by the user's account context. The user must be signed in with Defra ID. A signed-in user whose Defra ID email address differs from the quote's is first sent to the check email page, until they choose to continue with it.
 *     responses:
 *       200:
 *         description: HTML page
 *         content:
 *           text/html:
 *             schema:
 *               type: string
 *       302:
 *         description: Redirect to Defra ID sign-in if not authenticated, or to the check email page when the signed-in email address differs from the quote's
 *   post:
 *     tags:
 *       - RequestToUse
 *     summary: Submit the enter address form
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             type: object
 *             required:
 *               - formVariant
 *               - addressLine1
 *               - townOrCity
 *               - postcode
 *             properties:
 *               formVariant:
 *                 type: string
 *                 enum:
 *                   - individual
 *                   - employee
 *                   - agent
 *               fullName:
 *                 type: string
 *                 description: Required when the variant is agent
 *               addressLine1:
 *                 type: string
 *               addressLine2:
 *                 type: string
 *               townOrCity:
 *                 type: string
 *               county:
 *                 type: string
 *               postcode:
 *                 type: string
 *     responses:
 *       303:
 *         description: Redirect to the review details page, or back to the form on validation failure or a stale or tampered variant field. When the signed-in email address differs from the quote's and has not been continued with, redirect to the check email page instead; the submitted address is kept for when the user comes back
 */
export default [
  {
    method: 'GET',
    path: routePath,
    rules: { requireAuth: true },
    options: { pre: [{ method: redirectWhenEmailDiffers }] },
    ...requestToUseController({
      routeId,
      getViewModel
    })
  },
  {
    method: 'POST',
    path: routePath,
    rules: { requireAuth: true },
    options: {
      ...postController.options,
      pre: [
        { method: redirectWhenEmailDiffers },
        { method: redirectWhenFormVariantMismatch }
      ]
    },
    handler: postController.handler
  }
]
