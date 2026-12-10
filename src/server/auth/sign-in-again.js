import { getSafeRedirect } from '../common/helpers/safe-redirect.js'
import {
  AUTH_SIGN_IN_PATH,
  REDIRECT_TO_QUERY_PARAM,
  SIGN_IN_AGAIN_QUERY_PARAM
} from './auth-urls.js'

// Like changing organisation: remembers the page to return to, then starts a
// sign-in with one extra request to Defra ID. The sign-in callback deals with
// the account changing, and the page it returns to asks again
export const signInAgainController = {
  handler(request, h) {
    request.yar.set(
      'redirectTo',
      getSafeRedirect(request.query[REDIRECT_TO_QUERY_PARAM])
    )
    return h.redirect(`${AUTH_SIGN_IN_PATH}?${SIGN_IN_AGAIN_QUERY_PARAM}=true`)
  },
  options: {
    auth: false
  }
}
