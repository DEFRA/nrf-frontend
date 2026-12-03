import { getSafeRedirect } from '../common/helpers/safe-redirect.js'
import { routePath as startPath } from '../manage/start-page/route-path.js'
import { AUTH_SIGN_OUT_PATH, REDIRECT_TO_QUERY_PARAM } from './auth-urls.js'

// Set here and read once by the sign-out callback, which then sends the user
// to sign in rather than to the start page
export const SIGN_IN_AGAIN_SESSION_KEY = 'signInAgain'

export const signInAgainController = {
  handler(request, h) {
    // Nothing to sign out of, so nothing is remembered for a later sign-out
    if (!request.auth.credentials) {
      return h.redirect(startPath)
    }

    request.yar.set(
      'redirectTo',
      getSafeRedirect(request.query[REDIRECT_TO_QUERY_PARAM])
    )
    request.yar.set(SIGN_IN_AGAIN_SESSION_KEY, true)
    return h.redirect(AUTH_SIGN_OUT_PATH)
  }
}
