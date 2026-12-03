import { routePath as alreadyCommittedPath } from '../already-committed/route-path.js'
import { routePath as emailConfirmationPath } from '../email-confirmation/route-path.js'
import { routePath as quoteNotMatchedPath } from '../quote-not-matched/route-path.js'

/**
 * @param {import('../../common/services/nrf-backend.js').EmailQuoteLinkResult} result
 * @returns {string} path of the page to redirect to
 */
export default function getNextPage({ matched, committed }) {
  if (!matched) {
    return quoteNotMatchedPath
  }
  return committed ? alreadyCommittedPath : emailConfirmationPath
}
