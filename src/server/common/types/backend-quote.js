// JSDoc typedef for a quote as the backend's GET /quotes/{reference} returns
// it, as far as the frontend reads it. The module has no runtime code.

/**
 * A calculation's figures, as far as the certificate shows them.
 * @typedef {object} CertificateLevy
 * @property {number} units
 * @property {string} amountExcludingVat
 * @property {string} amountInflationAdjusted
 */

/**
 * An EDP a quote is priced for, as far as the frontend reads it.
 * @typedef {object} BackendEdp
 * @property {number} edpId
 * @property {string} edpName
 * @property {CertificateLevy} levyGbp
 */

/**
 * What a quote's commitment certificate committed to.
 * @typedef {object} CommitmentCertificate
 * @property {string} createdAt - ISO 8601 date-time
 * @property {string} expiresOn - YYYY-MM-DD
 * @property {string | null} organisationName - null for an individual
 * @property {BackendEdp[]} edps
 */

/**
 * @typedef {object} BackendQuote
 * @property {string} reference
 * @property {string | null} planningType
 * @property {number | string | null} housingUnits
 * @property {{ userInputType: string, filename: string | null, geoJsonWgs84: string | null }} boundary
 * @property {{ address: string }} email
 * @property {{ defraId: string | null, email: string | null } | null} user - the Defra ID user who committed to the quote, null before then
 * @property {BackendEdp[]} [edps] - the current EDPs, while the quote has no certificate
 * @property {CommitmentCertificate | null} [commitmentCertificate] - set once the quote has been committed to
 * @property {{ name: string | null } | null} [organisation] - null for an individual
 * @property {string | null} [commitmentCertificateCreatedAt] - sent instead of commitmentCertificate by a backend without it
 */

export {}
