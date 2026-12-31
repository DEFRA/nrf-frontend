import { getPageTitle } from '../../common/helpers/page-title.js'
import { routePath as enterNrlReferencePath } from '../enter-nrl-reference/route-path.js'
import { routePath as startPagePath } from '../../manage/start-page/route-path.js'

/**
 * What the already committed page shows.
 * @typedef {object} AlreadyCommittedViewModel
 * @property {string} pageTitle
 * @property {string} pageHeading
 * @property {string} backLinkPath
 * @property {string} startPagePath
 */

/**
 * @param {import('../controller-get.js').ViewModelInput} [input]
 * @returns {AlreadyCommittedViewModel} view model for the NRL reference has already been used for a previous commitment page
 * @throws {Error} when the session holds no NRL reference: the retrieve quote session guard sends the user to the start page instead of this page
 */
export default function getViewModel({ session } = {}) {
  const { nrlReference } = session?.retrieveQuote ?? {}
  if (!nrlReference) {
    throw new Error('No NRL reference in the retrieve quote session')
  }

  const pageHeading = `${nrlReference} has already been used for a previous commitment`

  return {
    pageTitle: getPageTitle(pageHeading),
    pageHeading,
    backLinkPath: enterNrlReferencePath,
    startPagePath
  }
}
