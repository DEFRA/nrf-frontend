import { formatNumber } from '@defra/nrf-library'
import { getPageTitle } from '../../common/helpers/page-title.js'
import { routePath as enterOriginalReferencePath } from '../original-reference/route-path.js'

const pageHeading =
  'You can use your original commitment certificate for this planning application'

/**
 * What the use original commitment page shows.
 * @typedef {object} UseOriginalCommitmentViewModel
 * @property {string} pageTitle
 * @property {string} pageHeading
 * @property {string} backLinkPath
 * @property {string | undefined} originalReference
 * @property {string | undefined} originalHousingUnits
 */

/**
 * The saved reference and the saved housing units of the original commitment
 * certificate, for the page to show. Each is undefined until it is saved.
 * @param {import('../controller-get.js').ViewModelInput} [input]
 * @returns {UseOriginalCommitmentViewModel} view model for the use original commitment page
 */
export default function getViewModel({ session } = {}) {
  const { originalNrlReference, originalHousingUnits } =
    session?.requestToUse ?? {}

  return {
    pageTitle: getPageTitle(pageHeading),
    pageHeading,
    backLinkPath: enterOriginalReferencePath,
    originalReference: originalNrlReference?.toUpperCase(),
    originalHousingUnits: formatNumber(originalHousingUnits)
  }
}
