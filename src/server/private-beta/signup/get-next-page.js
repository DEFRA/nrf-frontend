import { getSafeRedirect } from '../../common/helpers/safe-redirect.js'

/**
 * @param {import('../../common/types/session.js').PrivateBetaSessionData} formData
 * @returns {string} path of the page to redirect to
 */
export default function getNextPage({ redirectTo }) {
  return getSafeRedirect(redirectTo)
}
