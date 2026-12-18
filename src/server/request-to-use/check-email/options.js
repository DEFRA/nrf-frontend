export const continueWithEmailValue = 'continue'
export const signInAgainValue = 'different-email'

/**
 * A radio item on the check email page.
 * @typedef {object} CheckEmailOption
 * @property {string} value - the answer the option saves
 * @property {string} text - the option's label
 * @property {{ classes: string }} [label] - extra classes for the option's label
 */

/**
 * The radio items. The first names the email address the user signed in with.
 * @param {object} params
 * @param {string} params.email - the signed-in account's email address
 * @returns {CheckEmailOption[]} radio items for the radios macro
 */
export const checkEmailOptions = ({ email }) => [
  {
    value: continueWithEmailValue,
    text: `Continue with ${email}`,
    label: { classes: 'govuk-!-text-break-word' }
  },
  {
    value: signInAgainValue,
    text: 'Sign in again with a different email address'
  }
]
