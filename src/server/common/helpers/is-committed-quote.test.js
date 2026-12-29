import {
  committedQuote,
  committedQuoteWithoutCertificateObject,
  fullQuote
} from '../../../test-utils/fixtures/quote.js'
import { isCommittedQuote } from './is-committed-quote.js'

describe('isCommittedQuote', () => {
  it.each([
    {
      case: 'a quote with a certificate',
      quote: committedQuote,
      expected: true
    },
    {
      case: 'a committed quote sent without a certificate object',
      quote: committedQuoteWithoutCertificateObject,
      expected: true
    },
    {
      case: 'a quote with no certificate',
      quote: { ...fullQuote, commitmentCertificate: null },
      expected: false
    },
    { case: 'no quote', quote: null, expected: false }
  ])('should say whether $case is committed', ({ quote, expected }) => {
    expect(isCommittedQuote(quote)).toBe(expected)
  })
})
