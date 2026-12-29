import {
  certificateQuote,
  certificateQuoteWithoutCertificateObject
} from '../../../test-utils/fixtures/quote.js'
import { getCertificateValues } from './get-certificate-values.js'
import getViewModel from './get-view-model.js'

const viewModelOf = (quote) =>
  getViewModel({ quote, certificate: getCertificateValues(quote) })

describe('commitment certificate view model', () => {
  it('should format the values saved with the certificate', () => {
    expect(viewModelOf(certificateQuote)).toMatchObject({
      dateOfIssue: '1 September 2026',
      expiryDate: '1 March 2027',
      units: '120',
      provisionalAmount: '£4,500',
      inflationAdjustedAmount: '£4,725.50',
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
