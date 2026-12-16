import { getPageTitle } from '../../common/helpers/page-title.js'
import { hasContinuedWithEmail } from '../helpers/email-mismatch/index.js'
import { checkEmailOptions, signInAgainValue } from './options.js'

export const pageHeading = 'You have updated your email address'

/**
 * The option to show selected: what the user last answered, as long as it
 * still speaks for the signed-in account. Continuing was with one account's
 * email address, so it is not selected for another.
 * @param {object} [params]
 * @param {import('../helpers/email-mismatch/index.js').EmailCheckAnswers} [params.signin] - the saved sign in values
 * @param {import('../../common/helpers/get-signed-in-user.js').SignedInUser} [params.signedInUser] - undefined when signed out
 * @returns {string | undefined} the radio value
 */
const selectedOption = ({ signin, signedInUser } = {}) =>
  signin?.checkEmail === signInAgainValue ||
  hasContinuedWithEmail({ signin, signedInUser })
    ? signin.checkEmail
    : undefined

/**
 * @param {import('../controller-get.js').ViewModelInput} [input]
 * @returns {{ pageTitle: string, pageHeading: string, checkEmailOptions: import('./options.js').CheckEmailOption[], formData: { checkEmail: string | undefined } }} view model for the check email page
 */
export default function getViewModel({ session, signedInUser } = {}) {
  const { signin } = session?.requestToUse ?? {}

  return {
    pageTitle: getPageTitle(pageHeading),
    pageHeading,
    checkEmailOptions: checkEmailOptions({ email: signedInUser?.email }),
    formData: { checkEmail: selectedOption({ signin, signedInUser }) }
  }
}
