/**
 * A test of one version's wording uses this, so that it keeps testing that
 * version when new certificates are given a later one.
 * @template {typeof import('./fixtures/quote.js').certificateQuote | typeof import('./fixtures/quote.js').individualCertificateQuote} Quote
 * @param {object} params
 * @param {Quote} params.quote
 * @param {number} params.templateVersion
 * @returns {Quote} the certificate, as one created with that version of the wording
 */
export const withTemplateVersion = ({ quote, templateVersion }) => ({
  ...quote,
  commitmentCertificate: { ...quote.commitmentCertificate, templateVersion }
})
