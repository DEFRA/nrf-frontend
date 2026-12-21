import { vi } from 'vitest'

import { catchAll } from './errors.js'
import { createServer } from '../../server.js'
import {
  noAccessHeading,
  noAccessTitle
} from '../../../test-utils/fixtures/page-titles.js'
import { statusCodes } from '../constants/status-codes.js'

describe('#errors', () => {
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  it('Should provide expected Not Found page', async () => {
    const { result, statusCode } = await server.inject({
      method: 'GET',
      url: '/non-existent-path'
    })

    expect(result).toEqual(
      expect.stringContaining(
        'Page not found - Nature restoration levy - GOV.UK'
      )
    )
    expect(statusCode).toBe(statusCodes.notFound)
  })
})

describe('#catchAll', () => {
  const mockErrorLogger = vi.fn()
  const mockStack = 'Mock error stack'
  const errorPage = 'error/index'
  const mockRequest = (statusCode, data) => ({
    response: {
      isBoom: true,
      stack: mockStack,
      output: {
        statusCode
      },
      data
    },
    logger: { error: mockErrorLogger }
  })
  const mockToolkitView = vi.fn()
  const mockToolkitCode = vi.fn()
  const mockToolkitHeader = vi.fn()
  const mockToolkit = {
    view: mockToolkitView,
    code: mockToolkitCode,
    header: mockToolkitHeader
  }

  beforeEach(() => {
    mockToolkitView.mockReturnThis()
    mockToolkitCode.mockReturnThis()
    mockToolkitHeader.mockReturnThis()
  })

  it('Should provide expected "Not Found" page', () => {
    catchAll(mockRequest(statusCodes.notFound), mockToolkit)

    expect(mockErrorLogger).not.toHaveBeenCalled()
    expect(mockToolkitView).toHaveBeenCalledWith('error/404', {
      pageTitle: 'Page not found - Nature restoration levy - GOV.UK',
      pageHeading: 'Page not found',
      statusCode: statusCodes.notFound
    })
    expect(mockToolkitCode).toHaveBeenCalledWith(statusCodes.notFound)
    expect(mockToolkitHeader).not.toHaveBeenCalled()
  })

  it('Should provide expected "Forbidden" page', () => {
    catchAll(mockRequest(statusCodes.forbidden), mockToolkit)

    expect(mockErrorLogger).not.toHaveBeenCalled()
    expect(mockToolkitView).toHaveBeenCalledWith(errorPage, {
      pageTitle: 'Forbidden - Nature restoration levy - GOV.UK',
      pageHeading: 'Forbidden',
      statusCode: statusCodes.forbidden
    })
    expect(mockToolkitCode).toHaveBeenCalledWith(statusCodes.forbidden)
  })

  it('Should provide the "You do not have access to this service" page when access to the page is denied', () => {
    catchAll(
      mockRequest(statusCodes.forbidden, { noAccess: true }),
      mockToolkit
    )

    expect(mockErrorLogger).not.toHaveBeenCalled()
    expect(mockToolkitView).toHaveBeenCalledWith('error/no-access', {
      pageTitle: noAccessTitle,
      pageHeading: noAccessHeading,
      statusCode: statusCodes.forbidden
    })
    expect(mockToolkitCode).toHaveBeenCalledWith(statusCodes.forbidden)
  })

  it('Should provide expected "Unauthorized" page', () => {
    catchAll(mockRequest(statusCodes.unauthorized), mockToolkit)

    expect(mockErrorLogger).not.toHaveBeenCalled()
    expect(mockToolkitView).toHaveBeenCalledWith(errorPage, {
      pageTitle: 'Unauthorized - Nature restoration levy - GOV.UK',
      pageHeading: 'Unauthorized',
      statusCode: statusCodes.unauthorized
    })
    expect(mockToolkitCode).toHaveBeenCalledWith(statusCodes.unauthorized)
  })

  it('Should provide expected "Your details are incomplete" page', () => {
    catchAll(mockRequest(statusCodes.badRequest), mockToolkit)

    expect(mockErrorLogger).not.toHaveBeenCalled()
    expect(mockToolkitView).toHaveBeenCalledWith('error/400', {
      pageTitle:
        'Your details are incomplete - Nature restoration levy - GOV.UK',
      pageHeading: 'Your details are incomplete',
      statusCode: statusCodes.badRequest
    })
    expect(mockToolkitCode).toHaveBeenCalledWith(statusCodes.badRequest)

    const [, context] = mockToolkitView.mock.calls[0]
    expect(context.completeDetailsPath).toBeUndefined()
  })

  it('Should link the incomplete details page to where the error says', () => {
    catchAll(
      mockRequest(400, {
        completeDetailsPath: '/request-to-use/review-quote-details'
      }),
      mockToolkit
    )

    expect(mockToolkitView).toHaveBeenCalledWith('error/400', {
      pageTitle:
        'Your details are incomplete - Nature restoration levy - GOV.UK',
      pageHeading: 'Your details are incomplete',
      statusCode: 400,
      completeDetailsPath: '/request-to-use/review-quote-details'
    })
  })

  it('Should provide expected "Service unavailable" page and log error for serviceUnavailable', () => {
    catchAll(mockRequest(statusCodes.serviceUnavailable), mockToolkit)

    expect(mockErrorLogger).toHaveBeenCalledWith(
      expect.objectContaining({
        isBoom: true,
        stack: mockStack,
        output: { statusCode: statusCodes.serviceUnavailable }
      }),
      'Service unavailable'
    )
    expect(mockToolkitView).toHaveBeenCalledWith('error/503', {
      pageTitle: 'Service unavailable - Nature restoration levy - GOV.UK',
      pageHeading: 'Service unavailable',
      statusCode: statusCodes.serviceUnavailable
    })
    expect(mockToolkitCode).toHaveBeenCalledWith(statusCodes.serviceUnavailable)
  })

  it('Should provide expected default page', () => {
    catchAll(mockRequest(statusCodes.imATeapot), mockToolkit)

    expect(mockErrorLogger).not.toHaveBeenCalled()
    expect(mockToolkitView).toHaveBeenCalledWith(errorPage, {
      pageTitle: 'Something went wrong - Nature restoration levy - GOV.UK',
      pageHeading: 'Something went wrong',
      statusCode: statusCodes.imATeapot
    })
    expect(mockToolkitCode).toHaveBeenCalledWith(statusCodes.imATeapot)
  })

  it('Should keep on the error page the headers the error set for the caller', () => {
    const retryAfter = '1'
    const request = mockRequest(statusCodes.tooManyRequests)
    request.response.output.headers = { 'retry-after': retryAfter }

    catchAll(request, mockToolkit)

    expect(mockToolkitHeader).toHaveBeenCalledExactlyOnceWith(
      'retry-after',
      retryAfter
    )
    expect(mockToolkitCode).toHaveBeenCalledWith(429)
  })

  it('Should provide expected "Sorry, there is a problem with the service" page and log error for internalServerError', () => {
    catchAll(mockRequest(statusCodes.internalServerError), mockToolkit)

    expect(mockErrorLogger).toHaveBeenCalledWith(
      expect.objectContaining({
        isBoom: true,
        stack: mockStack,
        output: { statusCode: statusCodes.internalServerError }
      }),
      'Sorry, there is a problem with the service'
    )
    expect(mockToolkitView).toHaveBeenCalledWith('error/500', {
      pageTitle:
        'Sorry, there is a problem with the service - Nature restoration levy - GOV.UK',
      pageHeading: 'Sorry, there is a problem with the service',
      statusCode: statusCodes.internalServerError
    })
    expect(mockToolkitCode).toHaveBeenCalledWith(
      statusCodes.internalServerError
    )
  })

  it('Should provide expected "Sorry, there is a problem with the service" page and log error for badGateway', () => {
    catchAll(mockRequest(statusCodes.badGateway), mockToolkit)

    expect(mockErrorLogger).toHaveBeenCalledWith(
      expect.objectContaining({
        isBoom: true,
        stack: mockStack,
        output: { statusCode: statusCodes.badGateway }
      }),
      'Sorry, there is a problem with the service'
    )
    expect(mockToolkitView).toHaveBeenCalledWith(errorPage, {
      pageTitle:
        'Sorry, there is a problem with the service - Nature restoration levy - GOV.UK',
      pageHeading: 'Sorry, there is a problem with the service',
      statusCode: statusCodes.badGateway
    })
    expect(mockToolkitCode).toHaveBeenCalledWith(statusCodes.badGateway)
  })
})
