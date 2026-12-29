/**
 * Whether a quote has a commitment certificate. The backend sends the
 * certificate as an object; a backend without it sends only the creation date.
 *
 * @param {import('../types/backend-quote.js').BackendQuote | null} [quote]
 * @returns {boolean}
 */
export const isCommittedQuote = (quote) =>
  Boolean(quote?.commitmentCertificate ?? quote?.commitmentCertificateCreatedAt)
