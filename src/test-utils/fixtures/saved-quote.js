import { committedQuote, fullQuote } from './quote.js'
import { boundaryGeometryWgs84Text } from './boundary-geojson.js'

// A quote record as the backend returns it for a saved quote.
export const savedQuote = {
  ...fullQuote,
  planningType: 'full-planning-permission',
  housingUnits: 42,
  boundary: {
    userInputType: 'upload',
    filename: 'site-plan.geojson',
    // The backend maps this from PostGIS (ST_AsGeoJSON), so it is the checked
    // WGS84 geometry alone — not the boundary check response blob.
    geoJsonWgs84: boundaryGeometryWgs84Text
  }
}

const { edps: _uncommittedEdps, ...savedQuoteFields } = savedQuote

// A saved quote that has since been committed to, so its magic link must not
// open the review and amend page.
export const committedSavedQuote = {
  ...savedQuoteFields,
  commitmentCertificate: committedQuote.commitmentCertificate
}

/** committedSavedQuote as a backend that sends no certificate object returns it. */
export const committedSavedQuoteWithoutCertificateObject = {
  ...savedQuote,
  commitmentCertificateCreatedAt: committedQuote.commitmentCertificate.createdAt
}
