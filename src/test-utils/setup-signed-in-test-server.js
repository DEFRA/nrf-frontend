import { defraIdSignInHandlers } from './defra-id-sign-in-handlers.js'
import { mockUser } from './fixtures/mock-user.js'
import { setupMswServer } from './setup-msw-server.js'
import { setupTestServer } from './setup-test-server.js'
import { completeDefraSignIn } from './complete-defra-sign-in.js'
import { seedRequestToUseSession } from './setup-seeded-request-to-use-server.js'

/**
 * Completes a mocked Defra ID sign-in on the test server.
 * @typedef {(options?: { claims?: object, cookie?: string, signInUrl?: string }) => ReturnType<typeof completeDefraSignIn>} SignIn
 */

/**
 * The test server, and how to sign in to it.
 * @typedef {object} SignedInTestServer
 * @property {() => import('@hapi/hapi').Server} getServer
 * @property {SignIn} signIn
 * @property {import('msw/node').SetupServerApi} mswServer
 */

/**
 * Sets up a test server with mocked Defra ID endpoints, for pages behind requireAuth.
 * @returns {SignedInTestServer}
 * Pass `seedRequestToUse: true` to seed the request to use session after every response.
 * signIn takes optional `claims` (e.g. organisation claims) merged over the default mock user for that sign-in only
 * mswServer is the server the Defra ID handlers run on: register further
 * handlers (e.g. backend mocks) on it rather than creating a second msw
 * server, which would intercept and reject the Defra ID requests.
 */
export function setupSignedInTestServer({ seedRequestToUse = false } = {}) {
  let tokenClaims = mockUser

  const mswServer = setupMswServer(
    ...defraIdSignInHandlers({ getClaims: () => tokenClaims })
  )
  const getServer = setupTestServer()

  if (seedRequestToUse) {
    beforeAll(() => {
      getServer().ext('onPostHandler', seedRequestToUseSession)
    })
  }

  const signIn = ({ claims, ...options } = {}) => {
    tokenClaims = { ...mockUser, ...claims }
    return completeDefraSignIn({ server: getServer(), ...options })
  }

  return { getServer, signIn, mswServer }
}
