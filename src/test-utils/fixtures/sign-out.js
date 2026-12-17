/**
 * The parts of a signed-in user's session that the sign-out form carries,
 * shaped as Defra ID and createUserSession make them.
 */
export const signOutCredentials = {
  idToken: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ0ZXN0In0.c2lnbmF0dXJl',
  signOutState: 'dGVzdC1zaWduLW91dC1zdA'
}

// The sign-out callback, on the test frontend base URL, that Defra ID returns to
export const signedOutCallbackUrl = 'http://localhost:3000/login/signed-out'

// A callback URL other than the service's, that the sign-out fields reject
export const otherSignedOutCallbackUrl = 'https://example.com/login/signed-out'
