// Claims the mock OIDC provider issues in its ID/access tokens, mirroring what
// nrf-frontend reads from the Defra ID token in its sign-in callback
export const mockUser = {
  sub: 'user-123',
  email: 'test@example.com',
  firstName: 'Test',
  lastName: 'User',
  name: 'Test User'
}

// The email address of a Defra ID account other than the mock user's. The
// quote fixtures were created with the mock user's email, so signing in with
// this one is the only way a test can tell the two apart
export const defraIdAccountEmail = 'signed-in@example.com'

// The email address of a second account other than the mock user's, for when
// another account with a different address signs in after the one above
export const anotherDefraIdAccountEmail = 'another-account@example.com'

// The mock user as a Defra ID profile that carries no email address
export const mockUserWithoutEmail = Object.fromEntries(
  Object.entries(mockUser).filter(([key]) => key !== 'email')
)

// The Defra ID subject of a user other than the mock user, who signs in but
// did not commit to the quotes the fixtures describe
export const otherDefraIdUserSub = 'other-user-456'
