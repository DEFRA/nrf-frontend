import { commitmentCertificateGetController } from './controller-get.js'
import { createMockRequest } from '../../../test-utils/create-mock-request.js'
import { mockReadQuote } from '../../../test-utils/mock-get-quote.js'
import { setupMswServer } from '../../../test-utils/setup-msw-server.js'
import {
  certificateQuote,
  certificateQuoteWithoutEdp,
  uncommittedQuote
} from '../../../test-utils/fixtures/quote.js'

const mswServer = setupMswServer()

/**
 * Reads a quote's certificate and returns the request, to check its log.
 * @param {import('../../common/types/backend-quote.js').BackendQuote} quote
 * @returns {Promise<import('@hapi/hapi').Request>}
 */
const readCertificateOf = async (quote) => {
  mockReadQuote(mswServer, quote)
  const request = createMockRequest({ params: { reference: quote.reference } })
  const response = await commitmentCertificateGetController.handler(request)
  expect(response.output.statusCode).toBe(404)
  return request
}

describe('commitment certificate not found logging', () => {
  it('should warn, naming the reference, when a certificate has no committed EDP', async () => {
    const request = await readCertificateOf(certificateQuoteWithoutEdp)

    expect(request.logger.warn).toHaveBeenCalledWith(
      {
        event: {
          action: 'commitment-certificate-view',
          reason: 'no-committed-edp'
        }
      },
      expect.stringContaining(certificateQuote.reference)
    )
  })

  it('should log nothing for a quote with no certificate', async () => {
    const request = await readCertificateOf(uncommittedQuote)

    expect(request.logger.warn).not.toHaveBeenCalled()
  })
})
