import { getPageTitle } from '../../common/helpers/page-title.js'
import { routePath as enterNrlReferencePath } from '../enter-nrl-reference/route-path.js'
import { routePath as startPagePath } from '../../manage/start-page/route-path.js'

const fallbackHeading =
  'This NRL reference has already been used for a previous commitment'

/**
 * @param {import('../controller-get.js').ViewModelInput} [input]
 * @returns {{ pageTitle: string, pageHeading: string, backLinkPath: string, startPagePath: string }} view model for the NRL reference has already been used for a previous commitment page
 */
export default function getViewModel({ session } = {}) {
  const reference = session?.retrieveQuote?.nrlReference
  const pageHeading = reference
    ? `${reference} has already been used for a previous commitment`
    : fallbackHeading

  return {
    pageTitle: getPageTitle(pageHeading),
    pageHeading,
    backLinkPath: enterNrlReferencePath,
    startPagePath
  }
}
