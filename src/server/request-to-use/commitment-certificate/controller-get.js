import Boom from '@hapi/boom'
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
      return Boom.notFound()
    }

    await checkCertificateAccess({ request, quote })

    return h.view(
      'request-to-use/commitment-certificate/index',
      getViewModel({ quote, certificate })
    )
  }
}
