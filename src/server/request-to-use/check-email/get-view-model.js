import { getPageTitle } from '../../common/helpers/page-title.js'
import { checkEmailOptions } from './options.js'

export const pageHeading = 'You have updated your email address'

/**
 * @param {import('../controller-get.js').ViewModelInput} [input]
 * @returns {{ pageTitle: string, pageHeading: string, checkEmailOptions: { value: string, text: string }[], formData: { checkEmail: string | undefined } }} view model for the check email page
 */
export default function getViewModel({ session, signedInUser } = {}) {
  return {
    pageTitle: getPageTitle(pageHeading),
    pageHeading,
    checkEmailOptions: checkEmailOptions({ email: signedInUser?.email }),
    formData: { checkEmail: session?.requestToUse?.signin?.checkEmail }
  }
}
