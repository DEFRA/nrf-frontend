import { getPageTitle } from '../../common/helpers/page-title.js'

export const pageHeading =
  'Enter your email address to access the Manage the nature restoration levy service'

/**
 * @returns {import('../../common/types/view-model.js').ViewModel} template data
 */
export default function getViewModel() {
  return {
    pageTitle: getPageTitle(pageHeading),
    pageHeading
  }
}
