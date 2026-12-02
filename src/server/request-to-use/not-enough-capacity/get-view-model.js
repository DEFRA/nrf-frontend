import { getPageTitle } from '../../common/helpers/page-title.js'
import { isChangeMode } from '../../quote/helpers/change-mode/index.js'
import { routePath as reviewQuoteDetailsPath } from '../review-quote-details/route-path.js'
import { checkYourAnswersBackLinkPath } from '../helpers/change-answer/index.js'

const pageHeading = 'Not enough capacity remaining'

/**
 * @param {import('../controller-get.js').ViewModelInput} [input]
 * @returns {{ pageTitle: string, pageHeading: string, backLinkPath: string }} view model for the not enough capacity remaining page
 */
export default function getViewModel({ query } = {}) {
  return {
    pageTitle: getPageTitle(pageHeading),
    pageHeading,
    backLinkPath: isChangeMode(query)
      ? checkYourAnswersBackLinkPath
      : reviewQuoteDetailsPath
  }
}
