import { statusCodes } from '../constants/status-codes.js'
import { getPageTitle } from './page-title.js'

const errorTemplates = {
  [statusCodes.badRequest]: 'error/400',
  [statusCodes.forbidden]: 'error/403',
  [statusCodes.notFound]: 'error/404',
  [statusCodes.internalServerError]: 'error/500',
  [statusCodes.serviceUnavailable]: 'error/503'
}

function statusCodeMessage(statusCode) {
  switch (statusCode) {
    case statusCodes.notFound:
      return 'Page not found'
    case statusCodes.forbidden:
      return 'You do not have access to this service'
    case statusCodes.unauthorized:
      return 'Unauthorized'
    case statusCodes.badRequest:
      return 'Your details are incomplete'
    case statusCodes.serviceUnavailable:
      return 'Service unavailable'
    case statusCodes.badGateway:
    case statusCodes.internalServerError:
      return 'Sorry, there is a problem with the service'
    default:
      return 'Something went wrong'
  }
}

/**
 * Renders the error page for a Boom response status. Dedicated pages exist
 * for 400, 403, 404, 500 and 503; all other statuses use the generic error page.
 * @param {object} options - error page options
 * @param {number} options.statusCode - HTTP status of the Boom response
 * @param {string} options.errorMessage - human-readable message for the status
 * @param {string} [options.completeDetailsPath] - where the incomplete details page links to, when the error names one; the page's own link applies otherwise
 * @param {import('@hapi/hapi').ResponseToolkit} options.h - Hapi response toolkit
 * @returns {import('@hapi/hapi').ResponseObject} Hapi view response
 */
function renderErrorPage({ statusCode, errorMessage, completeDetailsPath, h }) {
  const template = errorTemplates[statusCode] ?? 'error/index'

  return h.view(template, {
    pageTitle: getPageTitle(errorMessage),
    pageHeading: errorMessage,
    statusCode,
    completeDetailsPath
  })
}

export function catchAll(request, h) {
  const { response } = request

  if (!('isBoom' in response)) {
    return h.continue
  }

  const statusCode = response.output.statusCode
  const errorMessage = statusCodeMessage(statusCode)

  if (statusCode >= statusCodes.internalServerError) {
    request.logger.error(response, errorMessage)
  }

  return renderErrorPage({
    statusCode,
    errorMessage,
    completeDetailsPath: response.data?.completeDetailsPath,
    h
  }).code(statusCode)
}
