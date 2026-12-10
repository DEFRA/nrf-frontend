import {
  signInController,
  signInOidcController,
  signOutController,
  signOutOidcController
} from './controller.js'
import { changeOrganisationController } from './change-organisation.js'
import { signInAgainController } from './sign-in-again.js'
import {
  CHANGE_ORGANISATION_PATH,
  RETURN_PATH,
  AUTH_SIGN_IN_PATH,
  AUTH_SIGN_OUT_PATH,
  SIGN_IN_AGAIN_PATH,
  SIGNED_OUT_PATH
} from './auth-urls.js'

/**
 * @openapi
 * /auth/sign-in:
 *   get:
 *     tags:
 *       - Auth
 *     summary: Initiate sign-in
 *     description: Redirects to DEFRA Identity OAuth authorization endpoint
 *     parameters:
 *       - in: query
 *         name: change-organisation
 *         schema:
 *           type: string
 *         description: When "true", asks Defra ID to show the organisation picker again
 *       - in: query
 *         name: sign-in-again
 *         schema:
 *           type: string
 *         description: When "true", asks Defra ID to show its sign-in screen again, whatever account is signed in
 *     responses:
 *       303:
 *         description: Redirect to OAuth provider
 * /auth/change-organisation:
 *   get:
 *     tags:
 *       - Auth
 *     summary: Change organisation
 *     description: Remembers the page to return to, then starts a sign-in that forces the Defra ID organisation picker
 *     parameters:
 *       - in: query
 *         name: redirectTo
 *         schema:
 *           type: string
 *         description: Relative path to return to after the user picks an organisation. Anything else returns the user to the start page.
 *     responses:
 *       302:
 *         description: Redirect to sign-in
 * /auth/sign-in-again:
 *   get:
 *     tags:
 *       - Auth
 *     summary: Sign in again
 *     description: Remembers the page to return to, then starts a sign-in that asks Defra ID to show its sign-in screen again, whatever account is signed in. The user is not signed out of the service, so turning back from Defra ID leaves them where they were.
 *     parameters:
 *       - in: query
 *         name: redirectTo
 *         schema:
 *           type: string
 *         description: Relative path to return to after the user signs in. Anything else returns the user to the start page.
 *     responses:
 *       302:
 *         description: Redirect to sign-in
 * /login/return:
 *   get:
 *     tags:
 *       - Auth
 *     summary: OAuth callback
 *     description: Handles the return from DEFRA Identity OAuth authorization
 *     parameters:
 *       - in: query
 *         name: code
 *         schema:
 *           type: string
 *         description: Authorization code
 *       - in: query
 *         name: state
 *         schema:
 *           type: string
 *         description: CSRF state parameter
 *       - in: query
 *         name: error
 *         schema:
 *           type: string
 *         description: Error code from OAuth provider
 *       - in: query
 *         name: error_description
 *         schema:
 *           type: string
 *         description: Error description from OAuth provider
 *     responses:
 *       200:
 *         description: Error page if authorization failed
 *         content:
 *           text/html:
 *             schema:
 *               type: string
 *       303:
 *         description: Redirect to home or original URL on success
 * /auth/sign-out:
 *   get:
 *     tags:
 *       - Auth
 *     summary: Sign out
 *     description: Clears the local session and redirects to the Defra ID end_session_endpoint
 *     responses:
 *       303:
 *         description: Redirect to Defra ID sign-out, or home if the OIDC config is unavailable
 * /login/signed-out:
 *   get:
 *     tags:
 *       - Auth
 *     summary: OIDC sign-out callback
 *     description: Handles the return from DEFRA Identity logout
 *     parameters:
 *       - in: query
 *         name: state
 *         schema:
 *           type: string
 *         description: Base64url-encoded state parameter
 *     responses:
 *       303:
 *         description: Redirect to home page
 */
export const auth = {
  plugin: {
    name: 'auth',
    register(server) {
      server.route([
        {
          method: 'GET',
          path: AUTH_SIGN_IN_PATH,
          ...signInController
        },
        {
          method: 'GET',
          path: CHANGE_ORGANISATION_PATH,
          ...changeOrganisationController
        },
        {
          method: 'GET',
          path: SIGN_IN_AGAIN_PATH,
          ...signInAgainController
        },
        {
          method: 'GET',
          path: RETURN_PATH,
          ...signInOidcController
        },
        {
          method: 'GET',
          path: AUTH_SIGN_OUT_PATH,
          ...signOutController
        },
        {
          method: 'GET',
          path: SIGNED_OUT_PATH,
          ...signOutOidcController
        }
      ])
    }
  }
}
