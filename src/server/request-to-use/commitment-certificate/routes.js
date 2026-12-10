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
 *     description: Renders the commitment certificate for a quote that has been committed to, so it can be printed or saved as a PDF. It does not require sign-in yet.
 *     parameters:
 *       - in: path
 *         name: reference
 *         required: true
 *         schema:
 *           type: string
 *           pattern: ^NRL-\d{6}$
 *     responses:
 *       200:
 *         description: HTML commitment certificate page
 *         content:
 *           text/html:
 *             schema:
 *               type: string
 *       404:
 *         description: The reference is malformed, unknown or has no commitment certificate
 */
export default [
  {
    method: 'GET',
    path: routePath,
    options: {
      validate: {
        params: joi.object({ reference: referenceParam }),
        failAction: respondNotFound
      }
    },
    ...commitmentCertificateGetController
  }
]
