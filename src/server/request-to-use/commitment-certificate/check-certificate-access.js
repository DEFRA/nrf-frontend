import Boom from '@hapi/boom'
import { metricsCounter } from '../../common/helpers/metrics.js'
import { hasEmailMismatch } from '../helpers/email-mismatch/index.js'

/**
 * Only the Defra ID user who committed to the quote may view its certificate.
 * A quote with no committed user belongs to nobody. The log messages name the
 * reference only, as emails are personal data.
 *
 * Counts every attempt by a signed-in user to view a certificate that exists,
 * and every one of those denied for a Defra ID mismatch, so the ratio of denied
 * to attempts can be charted. A quote with no owner is a 403 and a log, but not
 * a mismatch, so it is in the attempts only.
 * @param {object} params
 * @param {import('@hapi/hapi').Request} params.request - a signed-in request
 * @param {import('../../common/types/backend-quote.js').BackendQuote} params.quote
 * @returns {Promise<void>}
 * @throws {import('@hapi/boom').Boom} forbidden, flagged `noAccess` for the no access page, when the signed-in user is not the owner
 */
export async function checkCertificateAccess({ request, quote }) {
  const { profile } = request.auth.credentials
  const { reference } = quote
  const ownerDefraId = quote.user?.defraId

  await metricsCounter('commitmentCertificateAccessAttempt')

  if (ownerDefraId !== profile.id) {
    request.logger.info(
      `Commitment certificate access denied for ${reference}: signed-in user is not the quote owner`
    )
    if (ownerDefraId) {
      await metricsCounter('commitmentCertificateAccessDenied')
    }
    throw Boom.forbidden(undefined, { noAccess: true })
  }

  if (
    hasEmailMismatch({
      signedInUser: profile,
      quote: { email: quote.user.email }
    })
  ) {
    request.logger.warn(
      `Commitment certificate owner's Defra ID email does not match the email saved on quote ${reference}`
    )
  }
}
