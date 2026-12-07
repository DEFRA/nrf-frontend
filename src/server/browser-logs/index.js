import joi from 'joi'
import { sanitizedText } from '@defra/nrf-library'
import { browserLogsController } from './controller.js'
import { statusCodes } from '../common/constants/status-codes.js'

const MAX_STRING_LENGTH = 2000

const ACTION_VALUES = [
  'error',
  'info',
  'warning',
  'debug',
  'map-load',
  'map-element-missing',
  'plugin-unavailable',
  'deps-unavailable'
]

const ERROR_TYPE_VALUES = [
  'Error',
  'TypeError',
  'RangeError',
  'ReferenceError',
  'SyntaxError',
  'URIError',
  'EvalError'
]

const sanitizedString = sanitizedText(MAX_STRING_LENGTH)

/**
 * A browser log event as the payload schema accepts it.
 * @typedef {object} BrowserLogEvent
 * @property {'error' | 'warn' | 'info' | 'debug'} level
 * @property {string} message
 * @property {number | string} timestamp milliseconds since the epoch
 * @property {string} [action]
 * @property {string} [url]
 * @property {string} [userAgent]
 * @property {string} [stack]
 * @property {string} [errorType]
 */

const payloadSchema = joi.object({
  level: joi.string().valid('error', 'warn', 'info', 'debug').default('error'),
  message: sanitizedString.required(),
  timestamp: joi.number().required(),
  action: joi
    .string()
    .valid(...ACTION_VALUES)
    .optional(),
  url: joi.string().uri().max(MAX_STRING_LENGTH).optional(),
  userAgent: sanitizedString.optional(),
  stack: sanitizedString.optional(),
  errorType: joi
    .string()
    .valid(...ERROR_TYPE_VALUES)
    .optional()
})

export const browserLogs = {
  plugin: {
    name: 'browser-logs',
    register(server) {
      server.route({
        method: 'POST',
        path: '/api/browser-logs',
        options: {
          ...browserLogsController.options,
          validate: {
            payload: payloadSchema,
            failAction: (request, h, err) => {
              request.logger.info(
                { err },
                'Invalid browser log payload rejected'
              )
              return h.response().code(statusCodes.noContent).takeover()
            }
          }
        },
        handler: browserLogsController.handler
      })
    }
  }
}
