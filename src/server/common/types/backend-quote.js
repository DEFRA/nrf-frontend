// JSDoc typedef for a quote as the backend's GET /quotes/{reference} returns
// it, as far as the frontend reads it. The module has no runtime code.

/**
 * What a quote's commitment certificate keeps, whatever changes afterwards.
 * @typedef {object} CommitmentCertificate
 * @property {number} templateVersion
 * @property {string} expiresOn - YYYY-MM-DD
 * @property {string | null} organisationName - null for an individual
 */

/**
 * @typedef {object} BackendQuote
 * @property {string} reference
 * @property {string | null} planningType
 * @property {number | string | null} housingUnits
 * @property {{ userInputType: string, filename: string | null, geoJsonWgs84: string | null }} boundary
 * @property {{ address: string }} email
 * @property {{ defraId: string | null, email: string | null } | null} user - the Defra ID user who committed to the quote, null before then
 * @property {Array<{ edpId: number, edpName: string }>} edps
 * @property {string | null} [commitmentCertificateCreatedAt] - set once the quote has been committed to
 * @property {CommitmentCertificate | null} [commitmentCertificate] - set once the quote has been committed to
 */

export {}
