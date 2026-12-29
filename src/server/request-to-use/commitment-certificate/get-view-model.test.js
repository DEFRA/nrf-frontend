import {
  certificateExpiryDateText,
  certificateInflationAdjustedAmountText,
  certificateIssueDateText,
  certificateProvisionalAmountText,
  certificateQuote,
  certificateQuoteWithoutCertificateObject
} from '../../../test-utils/fixtures/quote.js'
import { getCertificateValues } from './get-certificate-values.js'
import getViewModel from './get-view-model.js'

/**
 * @param {import('../../common/types/backend-quote.js').BackendQuote} quote
 * @returns {import('./get-view-model.js').CertificateViewModel}
 */
const viewModelOf = (quote) =>
  getViewModel({ quote, certificate: getCertificateValues(quote) })

describe('commitment certificate view model', () => {
  it('should format the values saved with the certificate', () => {
    expect(viewModelOf(certificateQuote)).toMatchObject({
      dateOfIssue: certificateIssueDateText,
      expiryDate: certificateExpiryDateText,
      units: '120',
      provisionalAmount: certificateProvisionalAmountText,
      inflationAdjustedAmount: certificateInflationAdjustedAmountText,
      showMap: true
    })
  })

  it('should leave the map out for a quote with no boundary', () => {
    const viewModel = viewModelOf({
      ...certificateQuoteWithoutCertificateObject,
      boundary: null
    })

    expect(viewModel.showMap).toBe(false)
    expect(viewModel).not.toHaveProperty('boundaryGeojson')
  })
})
