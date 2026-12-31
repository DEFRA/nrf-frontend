import joi from 'joi'
import { referenceParam } from '@defra/nrf-library'
import { respondNotFound } from '../../common/helpers/respond-not-found.js'
import { commitmentCertificateGetController } from './controller-get.js'
import { routePath } from './route-path.js'

export { routePath }

/**
 * @openapi
 * /request-to-use/commitment-certificate/{reference}:
 *   get:
 *     tags:
 *       - RequestToUse
 *     summary: Nature restoration levy commitment certificate page
 *     description: Renders the commitment certificate for a quote that has been committed to, so it can be printed or saved as a PDF. Only the signed-in Defra ID user who committed to the quote, or a Natural England staff member on the commitment certificate allow-list, can view it. A signed-out visitor is sent to sign in and returned here afterwards.
 *     parameters:
 *       - in: path
 *         name: reference
 *         required: true
 *         schema:
 *           type: string
 *           pattern: ^[Nn][Rr][Ll]-\d{6}$
 *         description: Case-insensitive; a lowercase reference is uppercased before it is checked
 *     responses:
 *       200:
 *         description: HTML commitment certificate page
 *         content:
 *           text/html:
 *             schema:
 *               type: string
 *       302:
 *         description: Redirect to Defra ID sign-in for a signed-out visitor
 *       403:
 *         description: The signed-in user is neither the user who committed to the quote nor on the allow-list
 *       404:
 *         description: The reference is malformed, unknown or has no commitment certificate
 *       500:
 *         description: The certificate was created with a template version this release does not have
 */
export default [
  {
    method: 'GET',
    path: routePath,
    rules: { requireAuth: true },
    options: {
      validate: {
        params: joi.object({ reference: referenceParam.uppercase() }),
        failAction: respondNotFound
      }
    },
    ...commitmentCertificateGetController
  }
]
