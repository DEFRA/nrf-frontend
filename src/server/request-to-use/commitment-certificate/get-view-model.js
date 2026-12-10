import {
  addMonths,
  formatAddress,
  formatCurrency,
  formatDate
} from '@defra/nrf-library'
import { EDP_NAME } from '../../../shared/edp.js'
import { getPageTitle } from '../../common/helpers/page-title.js'

const pageHeading = 'Nature restoration levy – commitment certificate'
const certificateValidityMonths = 6
const habitatsRegulationsUrl =
  'https://www.gov.uk/guidance/habitats-regulations-assessments-protecting-a-european-site'
const callChargesUrl = 'https://www.gov.uk/call-charges'

/**
 * @typedef {object} CertificateQuote
 * @property {string} reference
 * @property {string} commitmentCertificateCreatedAt - ISO 8601 date-time
 * @property {string | null} developerFullName
 * @property {{ name: string | null } | null} organisation - null for an individual
 * @property {{ addressLine1: string, addressLine2?: string, townOrCity: string, county?: string, postcode: string } | null} address
 * @property {{ levyGbp: { units: number, amountExcludingVat: string, amountInflationAdjusted: string } }[]} edps
 */

/**
 * @typedef {object} CertificateViewModel
 * @property {string} pageTitle
 * @property {string} pageHeading
 * @property {string} nrlReference
 * @property {string} edpName
 * @property {string | null} developerFullName
 * @property {string | undefined} businessName - undefined for an individual
 * @property {string} address
 * @property {string} dateOfIssue
 * @property {string} expiryDate
 * @property {number} units
 * @property {string} provisionalAmount
 * @property {string} inflationAdjustedAmount
 * @property {string} habitatsRegulationsUrl
 * @property {string} callChargesUrl
 */

/**
 * @param {CertificateQuote} quote - a quote that has been committed to
 * @returns {CertificateViewModel} view model for the commitment certificate page
 */
export default function getViewModel(quote) {
  // Only the Norfolk EDP exists so far, so a certificate covers exactly one
  // EDP and its name and catchment come from EDP_NAME, as on the other pages
  const [edp] = quote.edps
  // Local time is the UK day because the server runs in Europe/London (Dockerfile
  // TZ, and vitest.config.js for tests); in UTC a summer certificate issued just
  // after midnight would show the previous day
  const issuedOn = new Date(quote.commitmentCertificateCreatedAt)
  const title = `${pageHeading} ${quote.reference}`

  return {
    pageTitle: getPageTitle(title),
    pageHeading,
    nrlReference: quote.reference,
    edpName: EDP_NAME,
    developerFullName: quote.developerFullName,
    businessName: quote.organisation?.name,
    address: formatAddress(quote.address, { singleLine: true }),
    dateOfIssue: formatDate(issuedOn),
    expiryDate: formatDate(addMonths(issuedOn, certificateValidityMonths)),
    units: edp.levyGbp.units,
    provisionalAmount: formatCurrency(edp.levyGbp.amountExcludingVat, {
      hideZeroPence: true
    }),
    inflationAdjustedAmount: formatCurrency(
      edp.levyGbp.amountInflationAdjusted,
      { hideZeroPence: true }
    ),
    habitatsRegulationsUrl,
    callChargesUrl
  }
}
