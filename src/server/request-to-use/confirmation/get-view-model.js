import { getPageTitle } from '../../common/helpers/page-title.js'

const pageHeading = 'Your details have been submitted'

/**
 * What the confirmation page shows.
 * @typedef {object} ConfirmationViewModel
 * @property {string} pageTitle
 * @property {string} pageHeading
 * @property {string | undefined} nrlReference
 */

/**
 * @param {import('../controller-get.js').ViewModelInput} [input]
 * @returns {ConfirmationViewModel} view model for the your details have been submitted page
 */
export default function getViewModel({ session } = {}) {
  return {
    pageTitle: getPageTitle(pageHeading),
    pageHeading,
    nrlReference: session?.requestToUse?.nrlReference
  }
}
