import { statusCodes } from '../../common/constants/status-codes.js'
import { signOutThroughDefraId } from '../../auth/sign-out.js'
import { routePath as enterAddressPath } from '../enter-address/route-path.js'
import { signInAgainValue } from './options.js'
import { saveCheckEmail } from './save-to-session.js'

/**
 * Continuing goes on to the enter address page. Signing in again signs the
 * user out of Defra ID, the form carrying the fields Defra ID needs, and comes
 * back there. Enter address needs a sign-in, so the user signs in again, and a
 * still different email address is asked about again.
 */
export const checkEmailPostController = {
  handler(request, h) {
    const sessionData = saveCheckEmail(request, request.payload)

    if (sessionData?.signin?.checkEmail === signInAgainValue) {
      return signOutThroughDefraId({
        request,
        h,
        redirectTo: enterAddressPath,
        keepJourneyAnswers: true
      })
    }

    return h.redirect(enterAddressPath).code(statusCodes.redirectAfterPost)
  }
}
