import { getPageTitle } from '../../common/helpers/page-title.js'

export const pageHeading = 'This link has expired'

/**
 * @returns {import('../../common/types/view-model.js').ViewModel} view model for the link expired page
 */
export default function getViewModel() {
  return {
    pageTitle: getPageTitle(pageHeading),
    pageHeading
  }
}
