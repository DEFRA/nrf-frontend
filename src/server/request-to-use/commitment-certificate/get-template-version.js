import Boom from '@hapi/boom'
import { createLogger } from '../../common/helpers/logging/logger.js'
import { templateVersions } from './versions/index.js'

const logger = createLogger()

/**
 * The version of the certificate's wording that a certificate was created
 * with. An unknown version never falls back to another one, which would show
 * wording the developer did not commit to.
 * @param {Pick<import('./versions/v1/get-view-model.js').CertificateQuote, 'reference' | 'commitmentCertificate'>} quote - a quote that has been committed to
 * @returns {import('./versions/index.js').TemplateVersion}
 * @throws {import('@hapi/boom').Boom} internal, when this release does not have the version
 */
export function getTemplateVersion({ reference, commitmentCertificate }) {
  const version = templateVersions.get(commitmentCertificate.templateVersion)

  if (!version) {
    const error = Boom.internal(
      `Commitment certificate ${reference} has an unknown template version: ${commitmentCertificate.templateVersion}`
    )
    logger.error(error, error.message)
    throw error
  }

  return version
}
