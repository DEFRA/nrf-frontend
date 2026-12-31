import Boom from '@hapi/boom'
import { getQuoteFromBackend } from '../../common/services/nrf-backend.js'
import { checkCertificateAccess } from './check-certificate-access.js'
import { getTemplateVersion } from './get-template-version.js'

export const commitmentCertificateGetController = {
  async handler(request, h) {
    const { payload: quote } = await getQuoteFromBackend({
      reference: request.params.reference
    })

    if (!quote.commitmentCertificate || !quote.edps?.length) {
      return Boom.notFound()
    }

    await checkCertificateAccess({ request, quote })

    const { template, getViewModel } = getTemplateVersion(quote)
    return h.view(template, getViewModel(quote))
  }
}
