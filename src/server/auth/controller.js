import crypto from 'node:crypto'
import Jwt from '@hapi/jwt'
import joi from 'joi'
import { createLogger } from '../common/helpers/logging/logger.js'
import { getSafeRedirect } from '../common/helpers/safe-redirect.js'
import { createUserSession } from '../plugins/defra-identity.js'
import { config } from '../../config/config.js'
import { getOidcConfig } from './get-oidc-config.js'
import {
  AUTH_SIGN_IN_PATH,
  CHANGE_ORGANISATION_QUERY_PARAM,
  REDIRECT_TO_QUERY_PARAM,
  RETURN_PATH
} from './auth-urls.js'
import { statusCodes } from '../common/constants/status-codes.js'
import { buildFrontendUrl } from '../common/helpers/build-frontend-url.js'
import { routePath as startPath } from '../manage/start-page/route-path.js'
import { getOrganisationFromToken } from './get-organisation-from-auth-token.js'
import { requestToUseSession } from '../request-to-use/helpers/request-to-use-session/index.js'
import { clearAllSessionData } from '../common/helpers/journey-session/index.js'
import { signOutFormFieldKeys } from './sign-out-form.js'
import {
  SIGNED_OUT_REDIRECT_KEY,
  SIGN_OUT_STATE_KEY,
  clearSignedInUserAnswers,
  signOutThroughDefraId
} from './sign-out.js'

const signInCallbackAction = 'sign-in-callback'

// The error codes OAuth 2.0 (RFC 6749 section 4.1.2.1) and OpenID Connect
// define for the authorisation response. The callback's query string can be
// set by anyone, so only these are logged.
const KNOWN_OAUTH_ERRORS = new Set([
  'invalid_request',
  'unauthorized_client',
  'access_denied',
  'unsupported_response_type',
  'invalid_scope',
  'server_error',
  'temporarily_unavailable',
  'interaction_required',
  'login_required',
  'account_selection_required',
  'consent_required',
  'invalid_request_uri',
  'invalid_request_object',
  'request_not_supported',
  'request_uri_not_supported',
  'registration_not_supported'
])

/**
 * @param {unknown} error - the error query parameter of the OAuth callback
 * @returns {string} the error code if OAuth defines it, otherwise 'unrecognised'
 */
const toLoggableOauthError = (error) =>
  typeof error === 'string' && KNOWN_OAUTH_ERRORS.has(error)
    ? error
    : 'unrecognised'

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
    clearSignedInUserAnswers(request)
  }
}

/**
 * Initiate OAuth flow - redirects to DEFRA Identity
 */
export const signInController = {
  async handler(request, h) {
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
      logger.warn(
        {
          event: {
            action: signInCallbackAction,
            outcome: 'failure',
            reason: 'oauth-error'
          }
        },
        `OAuth error: ${toLoggableOauthError(request.query.error)}`
      )
      return signInErrorView(
        h,
        request.query.error_description ||
          'Authentication failed. Please try again.'
      )
    }

    // Verify state parameter for CSRF protection
    const expectedState = request.yar.get('oauth_state')
    if (!expectedState || request.query.state !== expectedState) {
      logger.warn(
        {
          event: {
            action: signInCallbackAction,
            outcome: 'failure',
            reason: 'state-mismatch'
          }
        },
        'OAuth state mismatch'
      )
      return signInErrorView(
        h,
        'Invalid authentication state. Please try again.'
      )
    }
    request.yar.clear('oauth_state')

    // Check for authorization code
    if (!request.query.code) {
      logger.warn(
        {
          event: {
            action: signInCallbackAction,
            outcome: 'failure',
            reason: 'missing-authorization-code'
          }
        },
        'OAuth callback received without authorization code'
      )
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
        { event: { action: 'sign-in' } },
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
 * Sign out handler, for a posted sign-out form. Defra ID recommends a form POST
 * for its end session endpoint: the id token it needs can make a URL too long.
 * A user whose session has already ended has nothing to sign out of at Defra
 * ID, but what they entered is still cleared.
 */
export const signOutController = {
  handler(request, h) {
    if (!request.auth.isAuthenticated || !request.auth.credentials) {
      clearAllSessionData(request)
      return h.redirect(startPath).code(statusCodes.redirectAfterPost)
    }

    return signOutThroughDefraId({
      request,
      h,
      redirectTo: request.query[REDIRECT_TO_QUERY_PARAM]
    })
  },
  options: {
    // In try mode, so a POST whose session has ended still reaches the handler
    auth: { strategy: 'defra-session', mode: 'try' },
    validate: {
      payload: joi.object(signOutFormFieldKeys())
    }
  }
}

/**
 * DEFRA Identity logout callback - the post_logout_redirect_uri that B2C returns
 * to once sign-out completes. Verifies the state echoed through the provider
 * (a mismatch is logged but never blocks), then clears any residual session.
 */
export const signOutOidcController = {
  async handler(request, h) {
    const expectedState = request.yar.get(SIGN_OUT_STATE_KEY)
    request.yar.clear(SIGN_OUT_STATE_KEY)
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

    const redirect = request.yar.get(SIGNED_OUT_REDIRECT_KEY) || startPath
    request.yar.clear(SIGNED_OUT_REDIRECT_KEY)

    logger.info(
      { event: { action: 'sign-out-callback' } },
      'Sign-out callback completed'
    )
    return h.redirect(getSafeRedirect(redirect))
  },
  options: {
    auth: false // No authentication required for logout callback
  }
}
