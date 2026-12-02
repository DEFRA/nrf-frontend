import { getPageTitle } from '../../common/helpers/page-title.js'
import { routePath as reviewQuoteDetailsPath } from '../review-quote-details/route-path.js'

const pageHeading = 'Not enough capacity remaining'

/**
 * @returns {{ pageTitle: string, pageHeading: string, backLinkPath: string }} view model for the not enough capacity remaining page
 */
export default function getViewModel() {
  return {
    pageTitle: getPageTitle(pageHeading),
    pageHeading,
    backLinkPath: reviewQuoteDetailsPath
  }
}
