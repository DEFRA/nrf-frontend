import Boom from '@hapi/boom'
import { getQuoteFromBackend } from '../../common/services/nrf-backend.js'
import getViewModel from './get-view-model.js'

export const commitmentCertificateGetController = {
  async handler(request, h) {
    const { payload: quote } = await getQuoteFromBackend({
      reference: request.params.reference
    })

    if (!quote.commitmentCertificateCreatedAt || !quote.edps?.length) {
      return Boom.notFound()
    }

    return h.view(
      'request-to-use/commitment-certificate/index',
      getViewModel(quote)
    )
  }
}
