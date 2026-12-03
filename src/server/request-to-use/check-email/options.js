export const continueWithEmailValue = 'continue'
export const signInAgainValue = 'different-email'

/**
 * The radio items. The first names the email address the user signed in with.
 * @param {object} params
 * @param {string} params.email - the signed-in account's email address
 * @returns {{ value: string, text: string }[]} radio items for the radios macro
 */
export const checkEmailOptions = ({ email }) => [
  { value: continueWithEmailValue, text: `Continue with ${email}` },
  {
    value: signInAgainValue,
    text: 'Sign in again with a different email address'
  }
]
