/**
 * The email address shown for a request to use: the signed-in Defra ID
 * account's, or the quote's own until the user signs in. A signed-in profile
 * without an email leaves it undefined rather than show the quote's.
 * @param {object} [params]
 * @param {import('../../../common/helpers/get-signed-in-user.js').SignedInUser} [params.signedInUser] - undefined when signed out
 * @param {{ email?: string }} [params.quote] - the quote session data
 * @returns {string | undefined} the email address to show
 */
export const getRequestEmailAddress = ({ signedInUser, quote } = {}) =>
  signedInUser ? signedInUser.email : quote?.email
