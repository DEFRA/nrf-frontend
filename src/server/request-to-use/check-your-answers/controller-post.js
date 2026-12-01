import { statusCodes } from '../../common/constants/status-codes.js'
import { createCommitmentCertificateInBackend } from '../../common/services/nrf-backend.js'
import { getQuoteDataFromCache } from '../../quote/helpers/quote-session-cache/index.js'
import { routePath as confirmationPath } from '../confirmation/route-path.js'
import { buildRequestToUseAnswers } from '../helpers/build-request-to-use-answers/index.js'
import {
  getAddressForCurrentAccount,
  requestToUseSession
} from '../helpers/request-to-use-session/index.js'

export const checkYourAnswersPostController = {
  async handler(request, h) {
    // The route prerequisite has already rejected incomplete answers
    const requestToUse = requestToUseSession.get(request)
    const { nrlReference: reference, levy } = requestToUse

    await createCommitmentCertificateInBackend({
      reference,
      levy,
      answers: buildRequestToUseAnswers({
        requestToUse,
        address: getAddressForCurrentAccount(request),
        quote: getQuoteDataFromCache(request),
        profile: request.auth.credentials.profile
      })
    })
    return h.redirect(confirmationPath).code(statusCodes.redirectAfterPost)
  }
}
