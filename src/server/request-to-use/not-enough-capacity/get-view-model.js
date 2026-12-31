import { getPageTitle } from '../../common/helpers/page-title.js'
import { isChangeMode } from '../../quote/helpers/change-mode/index.js'
import { routePath as reviewQuoteDetailsPath } from '../review-quote-details/route-path.js'
import { checkYourAnswersBackLinkPath } from '../helpers/change-answer/index.js'

const pageHeading = 'Not enough capacity remaining'

/**
 * What the not enough capacity page shows.
 * @typedef {object} NotEnoughCapacityViewModel
 * @property {string} pageTitle
 * @property {string} pageHeading
 * @property {string} backLinkPath
 */

/**
 * @param {import('../controller-get.js').ViewModelInput} [input]
 * @returns {NotEnoughCapacityViewModel} view model for the not enough capacity remaining page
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
