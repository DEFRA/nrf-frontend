import crypto from 'node:crypto'
import Jwt from '@hapi/jwt'
import { createLogger } from '../common/helpers/logging/logger.js'
import { getSafeRedirect } from '../common/helpers/safe-redirect.js'
import { createUserSession } from '../plugins/defra-identity.js'
import { config } from '../../config/config.js'
import { getOidcConfig } from './get-oidc-config.js'
import {
  AUTH_SIGN_IN_PATH,
  CHANGE_ORGANISATION_QUERY_PARAM,
  RETURN_PATH,
  SIGNED_OUT_PATH
} from './auth-urls.js'
import { SIGN_IN_AGAIN_SESSION_KEY } from './sign-in-again.js'
import { statusCodes } from '../common/constants/status-codes.js'
import { buildFrontendUrl } from '../common/helpers/build-frontend-url.js'
import { routePath as startPath } from '../manage/start-page/route-path.js'
import { getOrganisationFromToken } from './get-organisation-from-auth-token.js'
import {
  clearAccountAnswers,
  requestToUseSession
} from '../request-to-use/helpers/request-to-use-session/index.js'
import { clearValidationFlashFromCache } from '../common/helpers/form-validation-session/index.js'

const logger = createLogger()

/**
 * @param {import('@hapi/hapi').ResponseToolkit} h
 * @param {string} error - message shown to the user
 * @param {number} [statusCode] - HTTP status of the error page
 * @returns {import('@hapi/hapi').ResponseObject} the sign-in error page
 */
const signInErrorView = (h, error, statusCode = statusCodes.badRequest) =>
  h
    .view('auth/sign-in-error', {
      pageTitle: 'Authentication error',
      heading: 'Authentication error',
      signInPath: AUTH_SIGN_IN_PATH,
      error
    })
    .code(statusCode)

/**
 * Drops the session the user had before signing in. Signing in as a different
 * account (not just re-signing in as the same one) also discards what the
 * previous account entered. The new relationship is compared with the
 * previous sign-in's, while that session is still cached, and with the
 * relationship the address was entered under, which outlives it. If either
 * differs, the answers are cleared.
 * @param {import('@hapi/hapi').Request} request
 * @param {string} [newRelationshipId] - currentRelationshipId from the new token
 * @returns {Promise<void>}
 */
async function discardPreviousSession(request, newRelationshipId) {
  const sessionCache = request.server.app.sessionCache
  const previousSessionId = request.yar.get('sessionId')
  let previousSession
  if (previousSessionId) {
    previousSession = await sessionCache.get(previousSessionId)
    await sessionCache.drop(previousSessionId)
  }

  const addressRelationshipId =
    requestToUseSession.get(request)?.signin?.relationshipId
  // null where there is nothing to compare with
  const previousRelationshipIds = [
    previousSession ? previousSession.profile?.currentRelationshipId : null,
    addressRelationshipId ?? null
  ]

  if (
    previousRelationshipIds.some(
      (relationshipId) =>
        relationshipId !== null && relationshipId !== newRelationshipId
    )
  ) {
    clearAccountAnswers(request)
    clearValidationFlashFromCache(request)
  }
}

/**
 * Clears what the signed-in user entered (their address and the account answers,
 * and any form values flashed after a failed post), so whoever signs in next on
 * this browser starts clean.
 * @param {import('@hapi/hapi').Request} request
 * @returns {void}
 */
function clearSignedInUserAnswers(request) {
  clearAccountAnswers(request)
  clearValidationFlashFromCache(request)
}

/**
 * Initiate OAuth flow - redirects to DEFRA Identity
 */
export const signInController = {
  async handler(request, h) {
    // The signed-out page has already acted on a sign in again before sending
    // the user here, so one still stored belongs to a sign-out the user turned
    // back from
    request.yar.clear(SIGN_IN_AGAIN_SESSION_KEY)

    // Build the OAuth authorization URL manually to include serviceId and policy
    const oidcConfig = await getOidcConfig(logger)

    const authUrl = new URL(oidcConfig.authorization_endpoint)
    const scope = config.get('defraId.scopes').join(' ')
    authUrl.searchParams.set('client_id', config.get('defraId.clientId'))
    authUrl.searchParams.set('response_type', 'code')
    authUrl.searchParams.set('redirect_uri', buildFrontendUrl(RETURN_PATH))
    authUrl.searchParams.set('scope', scope)
    authUrl.searchParams.set('serviceId', config.get('defraId.serviceId'))
    if (request.query[CHANGE_ORGANISATION_QUERY_PARAM] === 'true') {
      authUrl.searchParams.set('forceReselection', 'true')
    }

    // Generate and store state for CSRF protection
    const state = crypto.randomBytes(16).toString('base64url')
    request.yar.set('oauth_state', state)
    authUrl.searchParams.set('state', state)

    return h.redirect(authUrl.toString())
  },
  options: {
    auth: false // No auth required - this just redirects
  }
}

/**
 * OAuth callback handler - completes authentication
 * Manually exchanges authorization code for tokens to avoid Bell's automatic redirect
 */
export const signInOidcController = {
  async handler(request, h) {
    // Check for OAuth errors
    if (request.query.error) {
      logger.error('OAuth error:', {
        error: request.query.error,
        description: request.query.error_description
      })
      return signInErrorView(
        h,
        request.query.error_description ||
          'Authentication failed. Please try again.'
      )
    }

    // Verify state parameter for CSRF protection
    const expectedState = request.yar.get('oauth_state')
    if (!expectedState || request.query.state !== expectedState) {
      logger.error('OAuth state mismatch')
      return signInErrorView(
        h,
        'Invalid authentication state. Please try again.'
      )
    }
    request.yar.clear('oauth_state')

    // Check for authorization code
    if (!request.query.code) {
      logger.warn('OAuth callback received without authorization code')
      return signInErrorView(h, 'Authentication failed. Please try again.')
    }

    try {
      // Exchange authorization code for tokens
      const oidcConfig = await getOidcConfig(logger)

      const scope = config.get('defraId.scopes').join(' ')
      const urlParams = {
        grant_type: 'authorization_code',
        client_id: config.get('defraId.clientId'),
        client_secret: config.get('defraId.clientSecret'),
        code: request.query.code,
        redirect_uri: buildFrontendUrl(RETURN_PATH),
        scope
      }
      const tokenRes = await fetch(oidcConfig.token_endpoint, {
        method: 'POST',
        headers: {
          'content-type': 'application/x-www-form-urlencoded'
        },
        body: new URLSearchParams(urlParams).toString()
      })

      if (!tokenRes.ok) {
        throw new Error(
          `Token endpoint returned ${tokenRes.status} ${tokenRes.statusText}`
        )
      }

      const tokenResponse = await tokenRes.json()

      // Decode and extract user profile from ID token
      const decoded = Jwt.token.decode(tokenResponse.id_token)
      const { payload } = decoded.decoded

      const organisation = getOrganisationFromToken(payload)

      // Create Bell-compatible credentials structure
      const credentials = {
        provider: 'defra-id',
        token: tokenResponse.access_token,
        refreshToken: tokenResponse.refresh_token,
        idToken: tokenResponse.id_token,
        expiresIn: tokenResponse.expires_in,
        query: request.query,
        profile: {
          id: payload.sub,
          email: payload.email,
          firstName: payload.firstName,
          lastName: payload.lastName,
          name: payload.name,
          crn: payload.contactId || payload.uniqueReference,
          contactId: payload.contactId,
          uniqueReference: payload.uniqueReference,
          organisation,
          currentRelationshipId: payload.currentRelationshipId,
          roles: payload.roles,
          serviceRoles: payload.serviceRoles
        }
      }

      // Create user session
      const userSession = createUserSession(credentials)

      const sessionCache = request.server.app.sessionCache

      await discardPreviousSession(request, payload.currentRelationshipId)

      // Store session in cache
      await sessionCache.set(userSession.sessionId, userSession)

      // Store session ID in Yar
      request.yar.set('sessionId', userSession.sessionId)

      logger.info(
        `User ${userSession.profile.email || userSession.profile.crn} authenticated successfully`
      )

      // Redirect to original path or home
      const redirect = request.yar.get('redirectTo') || startPath
      request.yar.clear('redirectTo')

      return h.redirect(getSafeRedirect(redirect))
    } catch (error) {
      logger.error(error, 'Token exchange failed')
      return signInErrorView(
        h,
        'Authentication failed during token exchange. Please try again.',
        statusCodes.internalServerError
      )
    }
  },
  options: {
    auth: false // No authentication required - we handle OAuth manually
  }
}

/**
 * Sign out handler - clears the local session then redirects the browser to the
 * Defra ID end_session_endpoint to sign out of B2C and any upstream IdPs.
 *
 * This is a top-level GET redirect rather than a form POST: the app's CSP
 * `form-action` directive does not allow the B2C origin, so a form submission
 * from this page to the end_session_endpoint would be blocked by the browser.
 * A redirect is not a form submission, so `form-action` does not apply. The
 * id_token_hint therefore rides in the query string (B2C supports GET sign-out).
 */
export const signOutController = {
  async handler(request, h) {
    if (!request.auth.isAuthenticated || !request.auth.credentials) {
      return h.redirect(startPath)
    }

    const { sessionId, idToken } = request.auth.credentials

    // Clear the local session before handing off to Defra ID
    const sessionCache = request.server.app.sessionCache
    await sessionCache.drop(sessionId)
    request.yar.clear('sessionId')
    clearSignedInUserAnswers(request)

    logger.info(`User session ${sessionId} signed out`)

    try {
      const oidcConfig = await getOidcConfig(logger)
      const endSessionUrl = new URL(oidcConfig.end_session_endpoint)
      const postLogoutRedirectUri = buildFrontendUrl(SIGNED_OUT_PATH)
      const state = crypto.randomBytes(16).toString('base64url')
      request.yar.set('signout_state', state)
      endSessionUrl.searchParams.set('id_token_hint', idToken)
      endSessionUrl.searchParams.set(
        'post_logout_redirect_uri',
        postLogoutRedirectUri
      )
      endSessionUrl.searchParams.set('state', state)

      return h.redirect(endSessionUrl.toString())
    } catch (error) {
      // The local session is already cleared; fall back to home rather than 500
      logger.error(
        error,
        'Failed to build Defra ID sign-out URL; signed out locally only'
      )
      // The signed-out callback that acts on a sign in again never comes
      request.yar.clear(SIGN_IN_AGAIN_SESSION_KEY)
      return h.redirect(startPath)
    }
  },
  options: {
    auth: 'defra-session' // Requires active session
  }
}

/**
 * DEFRA Identity logout callback - the post_logout_redirect_uri that B2C returns
 * to once sign-out completes. Verifies the state echoed through the provider
 * (a mismatch is logged but never blocks), then clears any residual session.
 */
export const signOutOidcController = {
  async handler(request, h) {
    const expectedState = request.yar.get('signout_state')
    request.yar.clear('signout_state')
    if (expectedState && request.query.state !== expectedState) {
      logger.warn(
        { expected: expectedState, received: request.query.state },
        'Sign-out state mismatch'
      )
    }

    // Failsafe: clear any remaining session
    const sessionId = request.yar.get('sessionId')
    if (sessionId) {
      const sessionCache = request.server.app.sessionCache
      await sessionCache.drop(sessionId)
      request.yar.clear('sessionId')
      clearSignedInUserAnswers(request)
    }

    logger.info('Sign-out callback completed')

    // A sign in asked for again comes straight back to sign in, which returns
    // the user to the page it named
    const signInAgain = request.yar.get(SIGN_IN_AGAIN_SESSION_KEY) === true
    request.yar.clear(SIGN_IN_AGAIN_SESSION_KEY)

    return h.redirect(signInAgain ? AUTH_SIGN_IN_PATH : startPath)
  },
  options: {
    auth: false // No authentication required for logout callback
  }
}
