import {
  certificateEdp,
  certificateQuote,
  certificateQuoteWithoutCertificateObject,
  uncommittedQuote
} from '../../../test-utils/fixtures/quote.js'
import { norfolkEdpName } from '../../../test-utils/fixtures/edp-names.js'
import { getCertificateValues } from './get-certificate-values.js'

const { commitmentCertificate } = certificateQuote

describe('getCertificateValues', () => {
  it('should give the values saved with the certificate, not the current ones', () => {
    expect(getCertificateValues(certificateQuote)).toEqual({
      issuedOn: new Date(commitmentCertificate.createdAt),
      expiresOn: new Date(commitmentCertificate.expiresOn),
      edpName: certificateEdp.edpName,
      businessName: commitmentCertificate.organisationName,
      levyGbp: certificateEdp.levyGbp
    })
  })

  it("should give the quote's current values, with a six month expiry, when no certificate object is sent", () => {
    expect(
      getCertificateValues(certificateQuoteWithoutCertificateObject)
    ).toMatchObject({
      issuedOn: new Date(commitmentCertificate.createdAt),
      // Six calendar months on in UK time, so an hour later in UTC across the
      // clock change
      expiresOn: new Date('2027-03-01T11:00:00.000Z'),
      edpName: norfolkEdpName,
      businessName: certificateQuote.organisation.name,
      levyGbp: certificateEdp.levyGbp
    })
  })

  it('should give no business name for an individual when no certificate object is sent', () => {
    const values = getCertificateValues({
      ...certificateQuoteWithoutCertificateObject,
      organisation: null
    })

    expect(values.businessName).toBeUndefined()
  })

  it.each([
    {
      case: 'a certificate sent without its EDPs',
      quote: { ...certificateQuote, commitmentCertificate: {} }
    },
    {
      case: 'a certificate that committed to no EDP',
      quote: {
        ...certificateQuote,
        commitmentCertificate: { ...commitmentCertificate, edps: [] }
      }
    },
    {
      case: 'a quote that is not committed',
      quote: uncommittedQuote
    },
    {
      case: 'a committed quote with no EDP and no certificate object',
      quote: { ...certificateQuoteWithoutCertificateObject, edps: [] }
    }
  ])('should give nothing for $case', ({ quote }) => {
    expect(getCertificateValues(quote)).toBeNull()
  })
})
