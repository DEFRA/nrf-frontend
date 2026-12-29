import { addMonths } from '@defra/nrf-library'
import { EDP_NAME } from '../../../shared/edp.js'

// Only for a backend that sends no certificate object, so no expiry date
const certificateValidityMonths = 6

/**
 * @typedef {import('../../common/types/backend-quote.js').BackendQuote} BackendQuote
 * @typedef {import('../../common/types/backend-quote.js').CommitmentCertificate} CommitmentCertificate
 */

/**
 * What a certificate shows that can change after it is created.
 * @typedef {object} CertificateValues
 * @property {Date} issuedOn
 * @property {Date} expiresOn
 * @property {string} edpName
 * @property {string | null | undefined} businessName - not set for an individual
 * @property {import('../../common/types/backend-quote.js').CertificateLevy} levyGbp
 */

/**
 * The values saved when the certificate was created.
 * @param {CommitmentCertificate} certificate
 * @returns {CertificateValues | null} null when it committed to no EDP
 */
const fromCertificate = ({ createdAt, expiresOn, organisationName, edps }) => {
  // Only the Norfolk EDP exists so far, so a certificate covers exactly one
  // A certificate sent without its EDPs is not shown
  const [edp] = edps ?? []
  return edp
    ? {
        issuedOn: new Date(createdAt),
        expiresOn: new Date(expiresOn),
        edpName: edp.edpName,
        businessName: organisationName,
        levyGbp: edp.levyGbp
      }
    : null
}

/**
 * The quote's current values, from a backend that sends no certificate object.
 * @param {BackendQuote} quote
 * @returns {CertificateValues | null} null when the quote is not committed or has no EDP
 */
const fromQuote = ({ commitmentCertificateCreatedAt, organisation, edps }) => {
  const [edp] = edps ?? []
  if (!commitmentCertificateCreatedAt || !edp) {
    return null
  }
  const issuedOn = new Date(commitmentCertificateCreatedAt)
  return {
    issuedOn,
    expiresOn: addMonths(issuedOn, certificateValidityMonths),
    edpName: EDP_NAME,
    businessName: organisation?.name,
    levyGbp: edp.levyGbp
  }
}

/**
 * @param {BackendQuote} quote
 * @returns {CertificateValues | null} null when the quote has no certificate to show
 */
export const getCertificateValues = (quote) =>
  quote.commitmentCertificate
    ? fromCertificate(quote.commitmentCertificate)
    : fromQuote(quote)
