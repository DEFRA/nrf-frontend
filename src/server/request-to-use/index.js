import routesHaveNrlReference from './have-nrl-reference/routes.js'
import routesNoNrlReference from './no-nrl-reference/routes.js'
import routesEnterNrlReference from './enter-nrl-reference/routes.js'
import routesEnterEmail from './enter-email/routes.js'
import routesEmailConfirmation from './email-confirmation/routes.js'
import routesEnterAddress from './enter-address/routes.js'
import routesReviewDetails from './review-details/routes.js'
import routesCheckYourAnswers from './check-your-answers/routes.js'
import routesConfirmation from './confirmation/routes.js'
import routesReadThis from './read-this/routes.js'
import routesCommitmentCertificate from './commitment-certificate/routes.js'
import routesQuoteNotMatched from './quote-not-matched/routes.js'
import routesAlreadyCommitted from './already-committed/routes.js'
import routesReviewQuoteDetails from './review-quote-details/routes.js'
import routesAcceptLevy from './accept-levy/routes.js'
import routesVariation from './variation/routes.js'
import routesOriginalCommitted from './original-committed/routes.js'
import routesDeleteQuote from './delete-quote/routes.js'
import routesDeleteQuoteConfirmation from './delete-quote-confirmation/routes.js'
import routesOriginalReference from './original-reference/routes.js'
import routesDefraAccountUserType from './defra-account-user-type/routes.js'
import routesDefraAccountIndividual from './defra-account-individual/routes.js'
import routesDefraAccountOrganisation from './defra-account-organisation/routes.js'
import routesDefraAccountAgent from './defra-account-agent/routes.js'
import routesCheckEmail from './check-email/routes.js'
import routesChangePlanningType from './change/planning-type/routes.js'
import routesChangeConfirmHousing from './change/confirm-housing/routes.js'
import routesChangeUnitNumber from './change/unit-number/routes.js'
import routesChangeApplicationTypeNotAvailable from './change/application-type-not-available/routes.js'
import routesChangeNotHousing from './change/not-housing/routes.js'
import routesChangeBoundaryType from './change/boundary-type/routes.js'
import routesChangeDrawBoundary from './change/draw-boundary/routes.js'
import routesChangeUploadBoundary from './change/upload-boundary/routes.js'
import routesChangeCheckingFile from './change/checking-file/routes.js'
import routesChangeFilePreview from './change/file-preview/routes.js'
import routesChangeNotInEdp from './change/not-in-edp/routes.js'
import routesChangeExcludedArea from './change/excluded-area/routes.js'
import routesChangeEnterAddress from './change/enter-address/routes.js'
import routesChangeAcceptLevy from './change/accept-levy/routes.js'
import routesChangeVariation from './change/variation/routes.js'
import routesChangeOriginalCommitted from './change/original-committed/routes.js'
import routesChangeOriginalReference from './change/original-reference/routes.js'
import routesChangeOriginalReferenceNotMatched from './change/original-reference-not-matched/routes.js'
import routesChangeOriginalBoundaryNotMatched from './change/original-boundary-not-matched/routes.js'
import routesChangeDeleteQuote from './change/delete-quote/routes.js'
import routesChangeDeleteQuoteDetails from './change/delete-quote-details/routes.js'
import routesRetrieveQuote from './retrieve-quote/routes.js'
import routesLinkExpired from './link-expired/routes.js'
import routesOriginalReferenceNotMatched from './original-reference-not-matched/routes.js'
import routesOriginalBoundaryNotMatched from './original-boundary-not-matched/routes.js'
import routesNotEnoughCapacity from './not-enough-capacity/routes.js'
import routesUseOriginalCommitment from './use-original-commitment/routes.js'
import { checkForValidRetrieveQuoteSession } from './helpers/is-retrieve-quote-session-in-progress/index.js'
import { checkForValidReviewQuoteSession } from './helpers/is-review-quote-session-in-progress/index.js'

export const requestToUse = {
  plugin: {
    name: 'request-to-use',
    register(server) {
      server.ext('onPreHandler', checkForValidRetrieveQuoteSession, {
        sandbox: 'plugin'
      })
      server.ext('onPreHandler', checkForValidReviewQuoteSession, {
        sandbox: 'plugin'
      })

      server.route([
        ...routesHaveNrlReference,
        ...routesEnterNrlReference,
        ...routesNoNrlReference,
        ...routesEnterEmail,
        ...routesEmailConfirmation,
        ...routesEnterAddress,
        ...routesReviewDetails,
        ...routesCheckYourAnswers,
        ...routesConfirmation,
        ...routesReadThis,
        ...routesCommitmentCertificate,
        ...routesQuoteNotMatched,
        ...routesAlreadyCommitted,
        ...routesReviewQuoteDetails,
        ...routesAcceptLevy,
        ...routesVariation,
        ...routesOriginalCommitted,
        ...routesDeleteQuote,
        ...routesDeleteQuoteConfirmation,
        ...routesOriginalReference,
        ...routesDefraAccountUserType,
        ...routesDefraAccountIndividual,
        ...routesDefraAccountOrganisation,
        ...routesDefraAccountAgent,
        ...routesCheckEmail,
        ...routesChangePlanningType,
        ...routesChangeConfirmHousing,
        ...routesChangeUnitNumber,
        ...routesChangeApplicationTypeNotAvailable,
        ...routesChangeNotHousing,
        ...routesChangeBoundaryType,
        ...routesChangeDrawBoundary,
        ...routesChangeUploadBoundary,
        ...routesChangeCheckingFile,
        ...routesChangeFilePreview,
        ...routesChangeNotInEdp,
        ...routesChangeExcludedArea,
        ...routesChangeEnterAddress,
        ...routesChangeAcceptLevy,
        ...routesChangeVariation,
        ...routesChangeOriginalCommitted,
        ...routesChangeOriginalReference,
        ...routesChangeOriginalReferenceNotMatched,
        ...routesChangeOriginalBoundaryNotMatched,
        ...routesChangeDeleteQuote,
        ...routesChangeDeleteQuoteDetails,
        ...routesRetrieveQuote,
        ...routesLinkExpired,
        ...routesOriginalReferenceNotMatched,
        ...routesOriginalBoundaryNotMatched,
        ...routesNotEnoughCapacity,
        ...routesUseOriginalCommitment
      ])
    }
  }
}
