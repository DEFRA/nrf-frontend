import { statusCodes } from '../constants/status-codes.js'
import { getPageTitle } from './page-title.js'

const errorTemplates = {
  [statusCodes.badRequest]: 'error/400',
  [statusCodes.notFound]: 'error/404',
  [statusCodes.internalServerError]: 'error/500',
  [statusCodes.serviceUnavailable]: 'error/503'
}

function statusCodeMessage(statusCode) {
  switch (statusCode) {
    case statusCodes.notFound:
      return 'Page not found'
    case statusCodes.forbidden:
      return 'Forbidden'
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

const noAccessPage = {
  template: 'error/no-access',
  errorMessage: 'You do not have access to this service'
}

/**
 * Picks the error page for a Boom response. A 403 whose data sets `noAccess`
 * gets the no access page; otherwise dedicated pages exist for 400, 404, 500
 * and 503, and all other statuses use the generic error page.
 * @param {import('@hapi/boom').Boom} response - the Boom response
 * @returns {{ template: string, errorMessage: string }} the template and its heading
 */
function getErrorPage(response) {
  const { statusCode } = response.output

  if (statusCode === statusCodes.forbidden && response.data?.noAccess) {
    return noAccessPage
  }

  return {
    template: errorTemplates[statusCode] ?? 'error/index',
    errorMessage: statusCodeMessage(statusCode)
  }
}

/**
 * Renders an error page.
 * @param {object} options - error page options
 * @param {string} options.template - the error page's template
 * @param {number} options.statusCode - HTTP status of the Boom response
 * @param {string} options.errorMessage - human-readable message for the status
 * @param {string} [options.completeDetailsPath] - where the incomplete details page links to, when the error names one; the page's own link applies otherwise
 * @param {Record<string, string | string[]>} [options.headers] - headers the error set for the caller, such as Retry-After, which the new response would otherwise drop
 * @param {import('@hapi/hapi').ResponseToolkit} options.h - Hapi response toolkit
 * @returns {import('@hapi/hapi').ResponseObject} Hapi view response
 */
function renderErrorPage({
  template,
  statusCode,
  errorMessage,
  completeDetailsPath,
  headers = {},
  h
}) {
  const page = h.view(template, {
    pageTitle: getPageTitle(errorMessage),
    pageHeading: errorMessage,
    statusCode,
    completeDetailsPath
  })
  return Object.entries(headers).reduce(
    (response, [name, value]) => response.header(name, value),
    page
  )
}

export function catchAll(request, h) {
  const { response } = request

  if (!('isBoom' in response)) {
    return h.continue
  }

  const statusCode = response.output.statusCode
  const { template, errorMessage } = getErrorPage(response)

  if (statusCode >= statusCodes.internalServerError) {
    request.logger.error(response, errorMessage)
  }

  return renderErrorPage({
    template,
    statusCode,
    errorMessage,
    completeDetailsPath: response.data?.completeDetailsPath,
    headers: response.output.headers,
    h
  }).code(statusCode)
}
