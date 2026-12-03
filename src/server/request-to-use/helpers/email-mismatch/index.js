import { getQuoteDataFromCache } from '../../../quote/helpers/quote-session-cache/index.js'
import { getSignedInUser } from '../../../common/helpers/get-signed-in-user.js'
import { requestToUseSession } from '../request-to-use-session/index.js'
import { continueWithEmailValue } from '../../check-email/options.js'

const normaliseEmail = (email) =>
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
export const mustCheckEmail = (request) =>
  mustShowCheckEmail(request) &&
  requestToUseSession.get(request)?.signin?.checkEmail !==
    continueWithEmailValue
