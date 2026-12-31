import Boom from '@hapi/boom'
import joi from 'joi'
import { config } from '../../config/config.js'
import { mapValidationErrorsForDisplay } from '../common/helpers/form-validation.js'
import {
  setCookiePreferences,
  getCookiePreferences
} from './helpers/cookie-service.js'
import { COOKIE_ROUTE, CONFIRMATION_QUERY_PARAM } from './helpers/constants.js'
import {
  clearValidationFlashFromCache,
  getValidationFlashFromCache,
  saveValidationFlashToCache
} from '../common/helpers/form-validation-session/index.js'
import { statusCodes } from '../common/constants/status-codes.js'
import { routePath as startPagePath } from '../manage/start-page/route-path.js'
import { isSafeRedirect } from '../common/helpers/safe-redirect.js'
import { CSRF_TOKEN_LENGTH } from '../common/helpers/csrf.js'

const COOKIES_VIEW_ROUTE = 'cookies/index'
const ONE_HOUR_MS = 60 * 60 * 1000

const cookiesPageSettings = {
  pageTitle: 'Cookies on Nature restoration levy'
}

/**
 * @param {number} milliseconds a lifetime from config, which is set in whole hours
 * @returns {string} for example "4 hours"
 */
const formatHours = (milliseconds) => {
  const hours = milliseconds / ONE_HOUR_MS
  return `${hours} ${hours === 1 ? 'hour' : 'hours'}`
}

export const cookiesController = {
  options: {
    auth: false
  },
  handler(request, h) {
    const preferences = getCookiePreferences(request)
    const showSuccessBanner = request.query.success === 'true'
    let analyticsChoice
    if ([true, false].includes(preferences.analytics)) {
      analyticsChoice = preferences.analytics === true ? 'yes' : 'no'
    }
    const formValidationErrors = getValidationFlashFromCache(request)
    const redirectUrl = isSafeRedirect(request.query.redirectUrl)
      ? request.query.redirectUrl
      : ''
    const backUrl = redirectUrl || startPagePath

    return h.view(COOKIES_VIEW_ROUTE, {
      ...cookiesPageSettings,
      payload: {
        analytics: analyticsChoice
      },
      showSuccessBanner,
      backUrl,
      redirectUrl,
      sessionLifetime: formatHours(config.get('session.cookie.ttl')),
      privateBetaAccessLifetime: formatHours(
        config.get('privateBeta.accessTtl')
      ),
      validationErrors: formValidationErrors?.validationErrors
    })
  }
}
const validationMessage = 'Select if you want to accept analytics cookies'

export const cookiesSubmitController = {
  options: {
    auth: false,
    validate: {
      payload: joi.object({
        csrfToken: joi.string().max(CSRF_TOKEN_LENGTH).allow(''),
        analytics: joi.string().valid('yes', 'no').required().messages({
          'any.only': validationMessage,
          'string.empty': validationMessage,
          'any.required': validationMessage
        }),
        source: joi.string().valid('page', 'banner').optional(),
        redirectUrl: joi.string().allow('').max(2048).optional()
      }),
      failAction: (request, h, err) => {
        const { payload } = request
        const validationErrors = mapValidationErrorsForDisplay(err.details)
        saveValidationFlashToCache(request, {
          validationErrors,
          formSubmitData: payload
        })
        const redirectPath = isSafeRedirect(payload?.redirectUrl)
          ? `${request.path}?redirectUrl=${encodeURIComponent(payload.redirectUrl)}`
          : request.path
        return h
          .redirect(redirectPath)
          .code(statusCodes.redirectAfterPost)
          .takeover()
      }
    }
  },
  handler(request, h) {
    const { payload } = request
    const analytics = payload.analytics === 'yes'
    const isFromBanner = payload.source === 'banner'

    try {
      const hasSafeRedirect = isSafeRedirect(payload.redirectUrl)
      const safeRedirect = hasSafeRedirect ? payload.redirectUrl : startPagePath
      const successRedirect = hasSafeRedirect
        ? `${COOKIE_ROUTE}?success=true&redirectUrl=${encodeURIComponent(payload.redirectUrl)}`
        : `${COOKIE_ROUTE}?success=true`
      const bannerRedirect = `${safeRedirect}${safeRedirect.includes('?') ? '&' : '?'}${CONFIRMATION_QUERY_PARAM}=1`
      const redirectUrl = isFromBanner ? bannerRedirect : successRedirect

      const response = h
        .redirect(redirectUrl)
        .code(statusCodes.redirectAfterPost)

      setCookiePreferences(response, analytics)
      clearValidationFlashFromCache(request)

      return response
    } catch (error) {
      const msg = 'Error saving cookie preferences'
      request.logger.error(error, msg)
      throw Boom.internal(msg)
    }
  }
}
