import { getQuoteDataFromCache } from '../../../quote/helpers/quote-session-cache/index.js'
import { getSignedInUser } from '../../../common/helpers/get-signed-in-user.js'
import { requestToUseSession } from '../request-to-use-session/index.js'
import { continueWithEmailValue } from '../../check-email/options.js'

export const normaliseEmail = (email) =>
  String(email ?? '')
    .trim()
    .toLowerCase()

/**
 * Whether the signed-in Defra ID account's email address differs from the one
 * on the quote. An account without an email address is never a mismatch.
 * @param {object} [params]
 * @param {import('../../../common/helpers/get-signed-in-user.js').SignedInUser} [params.signedInUser] - undefined when signed out
 * @param {{ email?: string }} [params.quote] - the quote session data
 * @returns {boolean}
 */
export const hasEmailMismatch = ({ signedInUser, quote } = {}) => {
  const accountEmail = normaliseEmail(signedInUser?.email)
  const quoteEmail = normaliseEmail(quote?.email)

  return (
    accountEmail.includes('@') &&
    Boolean(quoteEmail) &&
    accountEmail !== quoteEmail
  )
}

/**
 * The sign in values that the email address check reads.
 * @typedef {object} EmailCheckAnswers
 * @property {string} [checkEmail] - the answer on the check email page
 * @property {string} [continuedWithEmail] - the email address the user chose to continue with
 */

/**
 * Whether the signed-in account is the one the user chose to continue with.
 * The answer is saved with the email address it was given for, so it counts
 * for that account only: another one that signs in later on the same browser,
 * once the first one's sign-in has gone, has not answered.
 * @param {object} [params]
 * @param {EmailCheckAnswers} [params.signin] - the saved sign in values
 * @param {import('../../../common/helpers/get-signed-in-user.js').SignedInUser} [params.signedInUser] - undefined when signed out
 * @returns {boolean}
 */
export const hasContinuedWithEmail = ({ signin, signedInUser } = {}) =>
  signin?.checkEmail === continueWithEmailValue &&
  signin.continuedWithEmail === normaliseEmail(signedInUser?.email)

/**
 * Whether the check email page is for this request: the signed-in account's
 * email address differs from the quote's.
 * @param {import('@hapi/hapi').Request} request
 * @returns {boolean}
 */
export const mustShowCheckEmail = (request) =>
  hasEmailMismatch({
    signedInUser: getSignedInUser(request),
    quote: getQuoteDataFromCache(request)
  })

/**
 * Whether the signed-in user must answer the check email page before going on:
 * their email address differs from the quote's and they have not chosen to
 * continue with it.
 * @param {import('@hapi/hapi').Request} request
 * @returns {boolean}
 */
export const mustCheckEmail = (request) => {
  const signedInUser = getSignedInUser(request)

  return (
    hasEmailMismatch({
      signedInUser,
      quote: getQuoteDataFromCache(request)
    }) &&
    !hasContinuedWithEmail({
      signin: requestToUseSession.get(request)?.signin,
      signedInUser
    })
  )
}
