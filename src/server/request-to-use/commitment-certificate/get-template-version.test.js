import { getTemplateVersion } from './get-template-version.js'
import {
  certificateQuote,
  unknownTemplateVersion,
  unknownVersionCertificateQuote
} from '../../../test-utils/fixtures/quote.js'
import { withTemplateVersion } from '../../../test-utils/with-template-version.js'
import { mockLogger } from '../../../test-utils/mock-logger.js'

vi.mock(import('../../common/helpers/logging/logger.js'), async () =>
  (await import('../../../test-utils/mock-logger.js')).mockLoggerModule()
)

describe('getTemplateVersion', () => {
  it('should give the template of the version the certificate was created with', () => {
    const versionOneQuote = withTemplateVersion({
      quote: certificateQuote,
      templateVersion: 1
    })

    expect(getTemplateVersion(versionOneQuote).template).toBe(
      'request-to-use/commitment-certificate/versions/v1/index'
    )
    expect(mockLogger.error).not.toHaveBeenCalled()
  })

  it('should log the NRL reference and the version, and throw an internal error, when the version is unknown', () => {
    const message = `Commitment certificate ${certificateQuote.reference} has an unknown template version: ${unknownTemplateVersion}`

    expect(() => getTemplateVersion(unknownVersionCertificateQuote)).toThrow(
      expect.objectContaining({
        message,
        output: expect.objectContaining({ statusCode: 500 })
      })
    )
    expect(mockLogger.error).toHaveBeenCalledWith(expect.any(Error), message)
  })
})
