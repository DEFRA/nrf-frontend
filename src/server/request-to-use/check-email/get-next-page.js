import {
  REDIRECT_TO_QUERY_PARAM,
  AUTH_SIGN_OUT_PATH
} from '../../auth/auth-urls.js'
import { routePath as enterAddressPath } from '../enter-address/route-path.js'
import { signInAgainValue } from './options.js'

/**
 * Continuing goes on to the enter address page. Signing in again signs the user
 * out and comes back there. Enter address needs a sign-in, so the user signs
 * in again, and a still different email address is asked about again.
 * @param {{ signin?: { checkEmail?: string } }} data - the merged request to use session data
 * @returns {string} path of the page to redirect to
 */
export default function getNextPage({ signin } = {}) {
  if (signin?.checkEmail === signInAgainValue) {
    return `${AUTH_SIGN_OUT_PATH}?${REDIRECT_TO_QUERY_PARAM}=${encodeURIComponent(enterAddressPath)}`
  }

  return enterAddressPath
}
