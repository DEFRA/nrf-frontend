import {
  signInController,
  signInOidcController,
  signOutController,
  signOutOidcController
} from './controller.js'
import Jwt from '@hapi/jwt'
import { http, HttpResponse } from 'msw'
import { getOidcConfig } from './get-oidc-config.js'
import { setupMswServer } from '../../test-utils/setup-msw-server.js'
import { describe, it, expect, vi } from 'vitest'
import { clearAccountAnswers } from '../request-to-use/helpers/request-to-use-session/index.js'
import { clearValidationFlashFromCache } from '../common/helpers/form-validation-session/index.js'

vi.mock('../request-to-use/helpers/request-to-use-session/index.js', () => ({
  clearAccountAnswers: vi.fn(),
  requestToUseSession: { get: vi.fn(() => null) }
}))
vi.mock('../common/helpers/form-validation-session/index.js', () => ({
  clearValidationFlashFromCache: vi.fn()
}))

const { tokenEndpoint } = vi.hoisted(() => ({
  tokenEndpoint: 'https://auth.example.com/token'
}))

vi.mock('./get-oidc-config.js', () => ({
  getOidcConfig: vi.fn(() => ({
    token_endpoint: tokenEndpoint,
    end_session_endpoint: 'https://auth.example.com/signout'
  }))
}))

vi.mock('../common/helpers/logging/logger.js', () => ({
  createLogger: () => ({
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn()
  })
}))

vi.mock('../common/helpers/safe-redirect.js', () => ({
  getSafeRedirect: vi.fn((path) => path)
}))

vi.mock('../plugins/defra-identity.js', () => ({
  createUserSession: vi.fn((credentials) => ({
    sessionId: 'mock-session-id',
    profile: credentials.profile
  }))
}))

vi.mock('../../config/config.js', () => ({
  config: {
    get: vi.fn((key) => {
      const config = {
        'defraId.scopes': ['openid', 'profile', 'email'],
        'defraId.clientId': 'mock-client-id',
        'defraId.clientSecret': 'mock-client-secret',
        frontendBaseUrl: 'http://localhost:3000',
        'defraId.serviceId': 'mock-service-id'
      }
      return config[key]
    })
  }
}))

const mockGetOidcConfig = vi.mocked(getOidcConfig)

const returnPath = '/request-to-use/enter-address'
// A literal, so renaming the key in the controller fails these tests
const redirectKey = 'signedOutRedirectTo'
const mswServer = setupMswServer()

describe('Auth Controllers', () => {
  describe('signInController', () => {
    it('should redirect to OAuth authorization URL with correct parameters', async () => {
      mockGetOidcConfig.mockResolvedValue({
        authorization_endpoint: 'https://auth.example.com/authorize'
      })

      const request = {
        query: {},
        yar: {
          set: vi.fn()
        }
      }
      const h = {
        redirect: vi.fn((url) => ({ redirect: url }))
      }

      await signInController.handler(request, h)

      expect(h.redirect).toHaveBeenCalledTimes(1)
      const redirectUrl = h.redirect.mock.calls[0][0]
      const url = new URL(redirectUrl)

      // Verify base URL
      expect(url.origin + url.pathname).toBe(
        'https://auth.example.com/authorize'
      )

      // Verify all required OAuth parameters
      expect(url.searchParams.get('client_id')).toBe('mock-client-id')
      expect(url.searchParams.get('response_type')).toBe('code')
      expect(url.searchParams.get('redirect_uri')).toBe(
        'http://localhost:3000/login/return'
      )
      expect(url.searchParams.get('scope')).toBe('openid profile email')
      expect(url.searchParams.get('serviceId')).toBe('mock-service-id')
      expect(url.searchParams.has('forceReselection')).toBe(false)
    })

    it('should ask Defra ID to show the organisation picker again when changing organisation', async () => {
      mockGetOidcConfig.mockResolvedValue({
        authorization_endpoint: 'https://auth.example.com/authorize'
      })

      const request = {
        query: { 'change-organisation': 'true' },
        yar: { set: vi.fn() }
      }
      const h = {
        redirect: vi.fn((url) => ({ redirect: url }))
      }

      await signInController.handler(request, h)

      const url = new URL(h.redirect.mock.calls[0][0])
      expect(url.searchParams.get('forceReselection')).toBe('true')
    })

    it('should generate and store state token for CSRF protection', async () => {
      mockGetOidcConfig.mockResolvedValue({
        authorization_endpoint: 'https://auth.example.com/authorize'
      })

      const request = {
        query: {},
        yar: {
          set: vi.fn()
        }
      }
      const h = {
        redirect: vi.fn((url) => ({ redirect: url }))
      }

      await signInController.handler(request, h)

      // Verify state was stored in Yar
      expect(request.yar.set).toHaveBeenCalledWith(
        'oauth_state',
        expect.any(String)
      )

      const storedState = request.yar.set.mock.calls[0][1]

      // Verify state is in the redirect URL
      const redirectUrl = h.redirect.mock.calls[0][0]
      const url = new URL(redirectUrl)
      expect(url.searchParams.get('state')).toBe(storedState)

      // Verify state is a non-empty string (crypto.randomBytes should generate it)
      expect(storedState).toBeTruthy()
      expect(typeof storedState).toBe('string')
      expect(storedState.length).toBeGreaterThan(0)
    })
  })

  describe('signInOidcController', () => {
    let request
    let h
    let mockSessionCache

    beforeEach(() => {
      mockSessionCache = {
        get: vi.fn(),
        set: vi.fn(),
        drop: vi.fn()
      }

      request = {
        query: {},
        yar: {
          get: vi.fn(),
          set: vi.fn(),
          clear: vi.fn()
        },
        server: {
          app: {
            sessionCache: mockSessionCache
          }
        }
      }

      h = {
        view: vi.fn((template, context) => {
          const response = {
            template,
            context,
            code: vi.fn((statusCode) => {
              response.statusCode = statusCode
              return response
            })
          }
          return response
        }),
        redirect: vi.fn((url) => ({ redirect: url }))
      }
    })

    it('should render error view when OAuth error is present', async () => {
      request.query.error = 'access_denied'
      request.query.error_description = 'User denied access'

      await signInOidcController.handler(request, h)

      expect(h.view).toHaveBeenCalledWith('auth/sign-in-error', {
        pageTitle: 'Authentication error',
        heading: 'Authentication error',
        signInPath: '/auth/sign-in',
        error: 'User denied access'
      })
      expect(h.view.mock.results[0].value.statusCode).toBe(400)
    })

    it('should render error view with default message when OAuth error has no description', async () => {
      request.query.error = 'server_error'

      await signInOidcController.handler(request, h)

      expect(h.view).toHaveBeenCalledWith('auth/sign-in-error', {
        pageTitle: 'Authentication error',
        heading: 'Authentication error',
        signInPath: '/auth/sign-in',
        error: 'Authentication failed. Please try again.'
      })
    })

    it('should render error view when state parameter is missing', async () => {
      request.query.code = 'auth-code'
      request.yar.get.mockReturnValue('expected-state')
      request.query.state = undefined

      await signInOidcController.handler(request, h)

      expect(h.view).toHaveBeenCalledWith('auth/sign-in-error', {
        pageTitle: 'Authentication error',
        heading: 'Authentication error',
        signInPath: '/auth/sign-in',
        error: 'Invalid authentication state. Please try again.'
      })
    })

    it('should render error view when state parameter does not match', async () => {
      request.query.code = 'auth-code'
      request.query.state = 'wrong-state'
      request.yar.get.mockReturnValue('expected-state')

      await signInOidcController.handler(request, h)

      expect(h.view).toHaveBeenCalledWith('auth/sign-in-error', {
        pageTitle: 'Authentication error',
        heading: 'Authentication error',
        signInPath: '/auth/sign-in',
        error: 'Invalid authentication state. Please try again.'
      })
    })

    it('should render error view when authorization code is missing', async () => {
      request.query.state = 'matching-state'
      request.yar.get.mockReturnValue('matching-state')
      // No code in query

      await signInOidcController.handler(request, h)

      expect(h.view).toHaveBeenCalledWith('auth/sign-in-error', {
        pageTitle: 'Authentication error',
        heading: 'Authentication error',
        signInPath: '/auth/sign-in',
        error: 'Authentication failed. Please try again.'
      })
    })

    it('should render error view when token exchange fails', async () => {
      request.query.code = 'auth-code'
      request.query.state = 'matching-state'
      request.yar.get.mockReturnValue('matching-state')

      mswServer.use(http.post(tokenEndpoint, () => HttpResponse.error()))

      await signInOidcController.handler(request, h)

      expect(h.view).toHaveBeenCalledWith('auth/sign-in-error', {
        pageTitle: 'Authentication error',
        heading: 'Authentication error',
        signInPath: '/auth/sign-in',
        error: 'Authentication failed during token exchange. Please try again.'
      })
      expect(h.view.mock.results[0].value.statusCode).toBe(500)
    })

    it('should successfully complete authentication flow', async () => {
      request.query.code = 'auth-code'
      request.query.state = 'matching-state'
      request.yar.get.mockImplementation(
        (key) =>
          ({ oauth_state: 'matching-state', redirectTo: '/dashboard' })[key]
      )

      const userPayload = {
        sub: 'user-123',
        email: 'test@example.com',
        given_name: 'Test',
        family_name: 'User',
        name: 'Test User',
        contactId: 'contact-123',
        uniqueReference: 'ref-123',
        currentRelationshipId: 'rel-123',
        roles: ['user'],
        serviceRoles: ['service-user']
      }
      const idToken = Jwt.token.generate(userPayload, { key: 'test-secret' })

      mswServer.use(
        http.post(tokenEndpoint, () =>
          HttpResponse.json({
            access_token: 'access-token',
            refresh_token: 'refresh-token',
            id_token: idToken,
            expires_in: 3600
          })
        )
      )

      await signInOidcController.handler(request, h)

      // Verify oauth_state is cleared (CSRF cleanup)
      expect(request.yar.clear).toHaveBeenCalledWith('oauth_state')

      // Verify session is created and stored
      expect(mockSessionCache.set).toHaveBeenCalledWith(
        'mock-session-id',
        expect.objectContaining({
          sessionId: 'mock-session-id'
        })
      )

      // Verify session ID is stored in Yar
      expect(request.yar.set).toHaveBeenCalledWith(
        'sessionId',
        'mock-session-id'
      )

      // Verify redirect state is cleared and user is redirected
      expect(request.yar.clear).toHaveBeenCalledWith('redirectTo')
      expect(h.redirect).toHaveBeenCalledWith('/dashboard')
    })

    describe('when signing in over an existing session', () => {
      const signInWithRelationship = async (
        previousRelationshipId,
        newRelationshipId
      ) => {
        request.query.code = 'auth-code'
        request.query.state = 'matching-state'
        request.yar.get.mockImplementation(
          (key) =>
            ({
              oauth_state: 'matching-state',
              sessionId: previousRelationshipId ? 'old-session-id' : undefined
            })[key]
        )
        mockSessionCache.get.mockResolvedValue(
          previousRelationshipId
            ? { profile: { currentRelationshipId: previousRelationshipId } }
            : undefined
        )
        const idToken = Jwt.token.generate(
          { sub: 'user-123', currentRelationshipId: newRelationshipId },
          { key: 'test-secret' }
        )
        mswServer.use(
          http.post(tokenEndpoint, () =>
            HttpResponse.json({
              access_token: 'access-token',
              refresh_token: 'refresh-token',
              id_token: idToken,
              expires_in: 3600
            })
          )
        )
        await signInOidcController.handler(request, h)
      }

      it('clears the previous account answers when the account changed', async () => {
        await signInWithRelationship('rel-old', 'rel-new')

        expect(clearAccountAnswers).toHaveBeenCalledWith(request)
        expect(clearValidationFlashFromCache).toHaveBeenCalledWith(request)
        expect(mockSessionCache.drop).toHaveBeenCalledWith('old-session-id')
      })

      it('keeps the answers when the same account is chosen again', async () => {
        await signInWithRelationship('rel-same', 'rel-same')

        expect(clearAccountAnswers).not.toHaveBeenCalled()
        expect(clearValidationFlashFromCache).not.toHaveBeenCalled()
      })

      it('keeps the answers when there was no previous session', async () => {
        await signInWithRelationship(undefined, 'rel-new')

        expect(clearAccountAnswers).not.toHaveBeenCalled()
      })
    })
  })
  describe('signOutController', () => {
    it('should redirect to home when user is not authenticated', async () => {
      const request = {
        auth: {
          isAuthenticated: false
        }
      }
      const h = {
        redirect: vi.fn((url) => ({ redirect: url }))
      }

      await signOutController.handler(request, h)

      expect(h.redirect).toHaveBeenCalledWith('/manage/start-page')
    })

    it('should redirect to home when credentials are missing', async () => {
      const request = {
        auth: {
          isAuthenticated: true,
          credentials: null
        }
      }
      const h = {
        redirect: vi.fn((url) => ({ redirect: url }))
      }

      await signOutController.handler(request, h)

      expect(h.redirect).toHaveBeenCalledWith('/manage/start-page')
    })

    it('should clear session and redirect to the end_session_endpoint', async () => {
      const mockSessionCache = {
        drop: vi.fn()
      }

      const request = {
        auth: {
          isAuthenticated: true,
          credentials: {
            sessionId: 'test-session-id',
            idToken: 'test-id-token'
          }
        },
        query: { redirectTo: returnPath },
        yar: {
          set: vi.fn(),
          clear: vi.fn()
        },
        server: {
          app: {
            sessionCache: mockSessionCache
          }
        }
      }
      const h = {
        redirect: vi.fn((url) => ({ redirect: url }))
      }

      await signOutController.handler(request, h)

      // Local session is cleared before handing off to Defra ID
      expect(mockSessionCache.drop).toHaveBeenCalledWith('test-session-id')
      expect(request.yar.clear).toHaveBeenCalledWith('sessionId')

      // What the user entered goes too, so whoever signs in next starts clean
      expect(clearAccountAnswers).toHaveBeenCalledWith(request)
      expect(clearValidationFlashFromCache).toHaveBeenCalledWith(request)

      // The page to return to is kept for the callback
      expect(request.yar.set).toHaveBeenCalledWith(redirectKey, returnPath)

      // A CSRF state is stored for the callback to verify
      const [, stateValue] = request.yar.set.mock.calls.find(
        ([key]) => key === 'signout_state'
      )

      // The browser is redirected to the end_session_endpoint with the hint,
      // callback URL and state in the query string
      const redirectUrl = new URL(h.redirect.mock.calls[0][0])
      expect(redirectUrl.origin + redirectUrl.pathname).toBe(
        'https://auth.example.com/signout'
      )
      expect(redirectUrl.searchParams.get('id_token_hint')).toBe(
        'test-id-token'
      )
      expect(redirectUrl.searchParams.get('post_logout_redirect_uri')).toBe(
        'http://localhost:3000/login/signed-out'
      )
      expect(redirectUrl.searchParams.get('state')).toBe(stateValue)
    })

    it('should fall back to the start page when the OIDC config cannot be fetched', async () => {
      mockGetOidcConfig.mockRejectedValueOnce(
        new Error('discovery fetch failed')
      )
      const mockSessionCache = {
        drop: vi.fn()
      }

      const request = {
        auth: {
          isAuthenticated: true,
          credentials: {
            sessionId: 'test-session-id',
            idToken: 'test-id-token'
          }
        },
        query: { redirectTo: returnPath },
        yar: {
          set: vi.fn(),
          clear: vi.fn()
        },
        server: {
          app: {
            sessionCache: mockSessionCache
          }
        }
      }
      const h = {
        redirect: vi.fn((url) => ({ redirect: url }))
      }

      await signOutController.handler(request, h)

      // Local sign-out still completes
      expect(mockSessionCache.drop).toHaveBeenCalledWith('test-session-id')
      expect(clearAccountAnswers).toHaveBeenCalledWith(request)
      expect(request.yar.clear).toHaveBeenCalledWith(redirectKey)
      expect(h.redirect).toHaveBeenCalledWith('/manage/start-page')
    })
  })

  describe('signOutOidcController', () => {
    const createYar = (values) => ({
      get: vi.fn((key) => values[key]),
      clear: vi.fn()
    })

    it('should clear the sign-out state and redirect home on a valid callback', async () => {
      const request = {
        query: { state: 'good-state' },
        yar: createYar({ signout_state: 'good-state' })
      }
      const h = {
        redirect: vi.fn((url) => ({ redirect: url }))
      }

      await signOutOidcController.handler(request, h)

      expect(request.yar.clear).toHaveBeenCalledWith('signout_state')
      expect(h.redirect).toHaveBeenCalledWith('/manage/start-page')
    })

    it('should send the user on to the page they asked to return to', async () => {
      const request = {
        query: { state: 'good-state' },
        yar: createYar({
          signout_state: 'good-state',
          signedOutRedirectTo: returnPath
        })
      }
      const h = {
        redirect: vi.fn((url) => ({ redirect: url }))
      }

      await signOutOidcController.handler(request, h)

      expect(request.yar.clear).toHaveBeenCalledWith(redirectKey)
      expect(h.redirect).toHaveBeenCalledWith(returnPath)
    })

    it('should redirect home even when the state does not match', async () => {
      const request = {
        query: { state: 'forged-state' },
        yar: createYar({ signout_state: 'good-state' })
      }
      const h = {
        redirect: vi.fn((url) => ({ redirect: url }))
      }

      await signOutOidcController.handler(request, h)

      expect(h.redirect).toHaveBeenCalledWith('/manage/start-page')
    })

    it('should redirect home when there is no state', async () => {
      const request = {
        query: {},
        yar: createYar({})
      }
      const h = {
        redirect: vi.fn((url) => ({ redirect: url }))
      }

      await signOutOidcController.handler(request, h)

      expect(h.redirect).toHaveBeenCalledWith('/manage/start-page')
    })

    it('should clear remaining session if present', async () => {
      const mockSessionCache = {
        drop: vi.fn()
      }

      const request = {
        query: {},
        yar: createYar({ sessionId: 'remaining-session-id' }),
        server: {
          app: {
            sessionCache: mockSessionCache
          }
        }
      }
      const h = {
        redirect: vi.fn((url) => ({ redirect: url }))
      }

      await signOutOidcController.handler(request, h)

      expect(mockSessionCache.drop).toHaveBeenCalledWith('remaining-session-id')
      expect(request.yar.clear).toHaveBeenCalledWith('sessionId')
      expect(clearAccountAnswers).toHaveBeenCalledWith(request)
      expect(h.redirect).toHaveBeenCalledWith('/manage/start-page')
    })
  })
})
