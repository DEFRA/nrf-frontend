import {
  formatAddress,
  formatCurrency,
  formatDate,
  formatNumber
} from '@defra/nrf-library'
import { getBoundaryMapMetadata } from '../../common/helpers/boundary-map-metadata/index.js'
import { getPageTitle } from '../../common/helpers/page-title.js'

const pageHeading = 'Nature restoration levy – commitment certificate'
const habitatsRegulationsUrl =
  'https://www.gov.uk/guidance/habitats-regulations-assessments-protecting-a-european-site'
const callChargesUrl = 'https://www.gov.uk/call-charges'

/**
 * @typedef {object} CertificateQuote
 * @property {string} reference
 * @property {string | null} developerFullName
 * @property {import('../../common/types/backend-quote.js').BackendQuote['boundary']} boundary
 * @property {{ addressLine1: string, addressLine2?: string, townOrCity: string, county?: string, postcode: string } | null} address
 */

/**
 * @typedef {object} CertificateViewModel
 * @property {string} pageTitle
 * @property {string} pageHeading
 * @property {string} nrlReference
 * @property {string} edpName
 * @property {string | null} developerFullName
 * @property {string | null | undefined} businessName - not set for an individual
 * @property {string} address
 * @property {string} dateOfIssue
 * @property {string} expiryDate
 * @property {string} units - the housing units, with a comma between thousands
 * @property {boolean} showMap - whether the quote has a boundary to draw
 * @property {string} [boundaryGeojson] - the boundary as GeoJSON text, when there is a map
 * @property {string} [existingBoundaryMetadata] - the bounds the map fits to as JSON text, when there is a map
 * @property {string} provisionalAmount
 * @property {string} inflationAdjustedAmount
 * @property {string} habitatsRegulationsUrl
 * @property {string} callChargesUrl
 */

/**
 * The saved boundary is PostGIS's GeoJSON text, which is valid by construction.
 * A quote with no boundary leaves the map out.
 * @param {CertificateQuote} quote
 * @returns {Pick<CertificateViewModel, 'showMap' | 'boundaryGeojson' | 'existingBoundaryMetadata'>}
 */
function getMapViewModel(quote) {
  const boundaryGeojson = quote.boundary?.geoJsonWgs84
  const boundaryMapMetadata = boundaryGeojson
    ? getBoundaryMapMetadata({ geometry: JSON.parse(boundaryGeojson) })
    : null

  if (boundaryMapMetadata === null) {
    return { showMap: false }
  }

  return {
    showMap: true,
    boundaryGeojson,
    existingBoundaryMetadata: JSON.stringify(boundaryMapMetadata)
  }
}

/**
 * @param {object} params
 * @param {CertificateQuote} params.quote - a quote that has been committed to
 * @param {import('./get-certificate-values.js').CertificateValues} params.certificate
 * @returns {CertificateViewModel} view model for the commitment certificate page
 */
export default function getViewModel({ quote, certificate }) {
  const { issuedOn, expiresOn, edpName, businessName, levyGbp } = certificate
  const title = `${pageHeading} ${quote.reference}`
  return {
    pageTitle: getPageTitle(title),
    pageHeading,
    nrlReference: quote.reference,
    edpName,
    developerFullName: quote.developerFullName,
    businessName,
    address: formatAddress(quote.address, { singleLine: true }),
    // Local time is the UK day because the server runs in Europe/London
    // (Dockerfile TZ, and vitest.config.js for tests); in UTC a summer
    // certificate issued just after midnight would show the previous day
    dateOfIssue: formatDate(issuedOn),
    expiryDate: formatDate(expiresOn),
    units: formatNumber(levyGbp.units),
    ...getMapViewModel(quote),
    provisionalAmount: formatCurrency(levyGbp.amountExcludingVat, {
      hideZeroPence: true
    }),
    inflationAdjustedAmount: formatCurrency(levyGbp.amountInflationAdjusted, {
      hideZeroPence: true
    }),
    habitatsRegulationsUrl,
    callChargesUrl
  }
}
