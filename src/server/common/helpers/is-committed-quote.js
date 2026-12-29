/**
 * Whether a quote has a commitment certificate. The backend sends the
 * certificate as an object; one that does not yet sends only the date it was
 * created.
 *
 * @param {import('../types/backend-quote.js').BackendQuote | null} [quote]
 * @returns {boolean}
 */
export const isCommittedQuote = (quote) =>
  Boolean(quote?.commitmentCertificate ?? quote?.commitmentCertificateCreatedAt)
