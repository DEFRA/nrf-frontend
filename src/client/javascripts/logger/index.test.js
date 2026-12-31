// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HttpResponse } from 'msw'
import { captureRequests } from '../../../test-utils/msw-capture.js'
import { setupMswServer } from '../../../test-utils/setup-msw-server.js'
import { logger } from './index.js'

const mswServer = setupMswServer()
const endpoint = { mswServer, method: 'post', url: '/api/browser-logs' }

describe('browser logger', () => {
  let requests

  /** @returns {Promise<Record<string, unknown>>} the one log sent, once it has arrived */
  const sentLog = async () => {
    await vi.waitFor(() => expect(requests).toHaveLength(1))
    return requests[0].body
  }

  beforeEach(() => {
    requests = captureRequests(endpoint)
  })

  it('posts an info log with its message, action and page', async () => {
    logger.info({ action: 'map-load' }, 'Map loaded')

    const log = await sentLog()
    expect(log).toMatchObject({
      level: 'info',
      message: 'Map loaded',
      action: 'map-load',
      url: window.location.href,
      userAgent: navigator.userAgent
    })
    expect(log.timestamp).toBeTypeOf('number')
    expect(requests[0].headers.get('content-type')).toBe('application/json')
  })

  it('posts an error log with its stack and type', async () => {
    const error = new Error('Something broke')

    logger.error(error, 'Map failed')

    expect(await sentLog()).toMatchObject({
      level: 'error',
      message: 'Map failed',
      action: 'error',
      stack: error.stack,
      errorType: 'Error'
    })
  })

  it('posts an error log when there is no error to describe', async () => {
    const missingError = null

    logger.error(missingError, 'Something went wrong')

    expect(await sentLog()).toMatchObject({
      level: 'error',
      message: 'Something went wrong'
    })
  })

  it('does not throw when the log cannot be sent', async () => {
    requests = captureRequests({
      ...endpoint,
      respond: () => HttpResponse.error()
    })
    const onUnhandled = vi.fn()
    process.on('unhandledRejection', onUnhandled)

    logger.info({ action: 'test' }, 'test')
    await sentLog()
    await new Promise((resolve) => setTimeout(resolve, 0))

    process.off('unhandledRejection', onUnhandled)
    expect(onUnhandled).not.toHaveBeenCalled()
  })
})
