/**
 * The parts of a signed-in user's session that the sign-out form carries.
 */
export const signOutCredentials = {
  idToken: 'test-id-token',
  signOutState: 'test-sign-out-state'
}

// The sign-out callback, on the test frontend base URL, that Defra ID returns to
export const signedOutCallbackUrl = 'http://localhost:3000/login/signed-out'
