import { CAPACITY_OUTCOMES } from '@defra/nrf-library'
import { statusCodes } from '../../common/constants/status-codes.js'
import { createCommitmentCertificateInBackend } from '../../common/services/nrf-backend.js'
import { getQuoteDataFromCache } from '../../quote/helpers/quote-session-cache/index.js'
import { currentTemplateVersion } from '../commitment-certificate/versions/index.js'
import { routePath as confirmationPath } from '../confirmation/route-path.js'
import { routePath as notEnoughCapacityPath } from '../not-enough-capacity/route-path.js'
import { buildRequestToUseAnswers } from '../helpers/build-request-to-use-answers/index.js'
import {
  getAddressForCurrentAccount,
  requestToUseSession
} from '../helpers/request-to-use-session/index.js'

// The change flag makes that page's Back link return to check your answers
const notEnoughCapacityFromHerePath = `${notEnoughCapacityPath}?change=true`

export const checkYourAnswersPostController = {
  async handler(request, h) {
    // The route prerequisite has already rejected incomplete answers
    const requestToUse = requestToUseSession.get(request)
    const { nrlReference: reference, levy } = requestToUse

    const outcome = await createCommitmentCertificateInBackend({
      reference,
      levy,
      templateVersion: currentTemplateVersion,
      answers: buildRequestToUseAnswers({
        requestToUse,
        address: getAddressForCurrentAccount(request),
        quote: getQuoteDataFromCache(request),
        profile: request.auth.credentials.profile
      })
    })
    const nextPath =
      outcome === CAPACITY_OUTCOMES.notEnoughCapacity
        ? notEnoughCapacityFromHerePath
        : confirmationPath
    return h.redirect(nextPath).code(statusCodes.redirectAfterPost)
  }
}
