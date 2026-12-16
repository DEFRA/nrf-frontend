import {
  signInController,
  signInOidcController,
  signOutController,
  signOutOidcController
} from './controller.js'
import { changeOrganisationController } from './change-organisation.js'
import {
  CHANGE_ORGANISATION_PATH,
  RETURN_PATH,
  AUTH_SIGN_IN_PATH,
  AUTH_SIGN_OUT_PATH,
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
 *   post:
 *     tags:
 *       - Auth
 *     summary: Sign out
 *     description: Clears the local session, then redirects the posted sign-out form to the Defra ID end_session_endpoint with a 307, so the browser posts the fields on to Defra ID. With defraId.signOutWithPost off (the Defra ID stub), it redirects with a 303 and the fields in the query instead. Defra ID then returns the user to /login/signed-out, which sends them on to the page given in redirectTo.
 *     parameters:
 *       - in: query
 *         name: redirectTo
 *         schema:
 *           type: string
 *         description: Relative path to return to once the user is signed out of Defra ID. Anything else returns the user to the start page.
 *     requestBody:
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             type: object
 *             properties:
 *               id_token_hint:
 *                 type: string
 *               post_logout_redirect_uri:
 *                 type: string
 *               state:
 *                 type: string
 *     responses:
 *       303:
 *         description: Redirect to Defra ID sign-out with the fields in the query (Defra ID stub), or home when signed out or the OIDC config is unavailable
 *       307:
 *         description: Redirect to the Defra ID end_session_endpoint, for the browser to post the form there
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
 *         description: Redirect to the page given to /auth/sign-out as redirectTo, or the start page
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
          path: RETURN_PATH,
          ...signInOidcController
        },
        {
          method: 'POST',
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
