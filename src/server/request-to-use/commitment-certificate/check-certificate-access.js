import Boom from '@hapi/boom'
import { INTERNAL_STAFF_ACCESS_TYPES } from '@defra/nrf-library'
import { metricsCounter } from '../../common/helpers/metrics.js'
import { hasInternalStaffAccessInBackend } from '../../common/services/nrf-backend.js'
import { hasEmailMismatch } from '../helpers/email-mismatch/index.js'

/**
 * Only the Defra ID user who committed to the quote, or a Natural England
 * staff member on the commitment certificate allow-list, may view its
 * certificate. A quote with no committed user belongs to nobody, but the
 * allow-list can still view it. The log messages name the reference, and for an
 * allow-listed view the viewer's Defra ID subject, but never an email.
 *
 * Counts every attempt by a signed-in user to view a certificate that exists,
 * and every one of those denied for a Defra ID mismatch, so the ratio of denied
 * to attempts can be charted. A quote with no owner is a 403 and a log, but not
 * a mismatch, so it is in the attempts only.
 * @param {object} params
 * @param {import('@hapi/hapi').Request} params.request - a signed-in request
 * @param {import('../../common/types/backend-quote.js').BackendQuote} params.quote
 * @returns {Promise<void>}
 * @throws {import('@hapi/boom').Boom} forbidden, flagged `noAccess` for the no access page, when the signed-in user is neither the owner nor on the allow-list
 */
export async function checkCertificateAccess({ request, quote }) {
  const { profile } = request.auth.credentials
  const { reference } = quote
  const ownerDefraId = quote.user?.defraId

  await metricsCounter('commitmentCertificateAccessAttempt')

  if (ownerDefraId !== profile.id) {
    await checkNonOwnerAccess({ request, quote })
    return
  }

  if (
    hasEmailMismatch({
      signedInUser: profile,
      quote: { email: quote.user.email }
    })
  ) {
    request.logger.warn(
      {
        event: {
          action: 'commitment-certificate-access',
          reason: 'email-mismatch'
        }
      },
      `Commitment certificate owner's Defra ID email does not match the email saved on quote ${reference}`
    )
  }
}

/**
 * Checked after the owner, so the usual case makes no backend call. If the
 * allow-list check fails the error propagates, so access is never granted by
 * default. An allow-listed view logs the viewer's Defra ID subject (a
 * pseudonymous ID, not their email), so it is known who opened another
 * person's certificate, and is counted separately to show how often staff use
 * the allow-list.
 * @param {object} params
 * @param {import('@hapi/hapi').Request} params.request - a signed-in request
 * @param {import('../../common/types/backend-quote.js').BackendQuote} params.quote
 * @returns {Promise<void>}
 * @throws {import('@hapi/boom').Boom} forbidden, flagged `noAccess` for the no access page, when the user is not on the allow-list
 */
async function checkNonOwnerAccess({ request, quote }) {
  const { reference } = quote
  const { profile } = request.auth.credentials

  if (await isOnAllowList(profile.email)) {
    request.logger.info(
      {
        event: {
          action: 'commitment-certificate-view',
          outcome: 'success',
          reason: 'allow-list'
        }
      },
      `Commitment certificate ${reference} viewed by a user on the allow-list, Defra ID ${profile.id}`
    )
    await metricsCounter('commitmentCertificateAccessAllowList')
    return
  }

  request.logger.info(
    {
      event: {
        action: 'commitment-certificate-access',
        reason: 'not-quote-owner'
      }
    },
    `Commitment certificate access denied for ${reference}: signed-in user is not the quote owner`
  )
  if (quote.user?.defraId) {
    await metricsCounter('commitmentCertificateAccessDenied')
  }
  throw Boom.forbidden(undefined, { noAccess: true })
}

/**
 * @param {string | undefined} email - the signed-in user's Defra ID email
 * @returns {Promise<boolean>} false without asking the backend when there is no email
 */
async function isOnAllowList(email) {
  if (!email) {
    return false
  }
  return hasInternalStaffAccessInBackend({
    accessType: INTERNAL_STAFF_ACCESS_TYPES.commitmentCertificate,
    email
  })
}
