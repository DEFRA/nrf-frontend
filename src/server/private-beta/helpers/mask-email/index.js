/**
 * Masks an email address for a log line, keeping its first character and its
 * domain so that a mistyped address can still be recognised.
 * @param {string} email - an email address that passed validation
 * @returns {string} for example `j***@example.com`
 */
export const maskEmail = (email) => {
  const at = email.indexOf('@')
  return `${email.slice(0, 1)}***${at === -1 ? '' : email.slice(at)}`
}
