import { getPageTitle } from '../../common/helpers/page-title.js'
import { routePath as enterEmailPath } from '../enter-email/route-path.js'

export const pageHeading = 'These details do not match our records'

/**
 * @param {unknown} _data - unused: the page renders no saved answers
 * @param {import('@hapi/hapi').RequestQuery} [_query] - unused: the parsed request query
 * @returns {import('../../common/types/view-model.js').ViewModel} view model for the quote not matched page
 */
export default function getViewModel() {
  return {
    pageTitle: getPageTitle(pageHeading),
    pageHeading,
    backLinkPath: enterEmailPath
  }
}
