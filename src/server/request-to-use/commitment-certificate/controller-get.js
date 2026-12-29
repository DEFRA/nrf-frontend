import Boom from '@hapi/boom'
import { isCommittedQuote } from '../../common/helpers/is-committed-quote.js'
import { getQuoteFromBackend } from '../../common/services/nrf-backend.js'
import { checkCertificateAccess } from './check-certificate-access.js'
import { getCertificateValues } from './get-certificate-values.js'
import getViewModel from './get-view-model.js'

export const commitmentCertificateGetController = {
  async handler(request, h) {
    const { payload: quote } = await getQuoteFromBackend({
      reference: request.params.reference
    })

    const certificate = getCertificateValues(quote)
    if (!certificate) {
      if (isCommittedQuote(quote)) {
        request.logger.warn(
          {
            event: {
              action: 'commitment-certificate-view',
              reason: 'no-committed-edp'
            }
          },
          `Commitment certificate ${quote.reference} cannot be shown: it has no committed EDP`
        )
      }
      return Boom.notFound()
    }

    await checkCertificateAccess({ request, quote })

    return h.view(
      'request-to-use/commitment-certificate/index',
      getViewModel({ quote, certificate })
    )
  }
}
