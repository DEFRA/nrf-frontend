import { vi } from 'vitest'

import hapi from '@hapi/hapi'
import { HttpResponse } from 'msw'
import { config } from '../../../config/config.js'
import * as createServerImport from '../../server.js'
import * as startServerImport from './start-server.js'
import { captureRequests } from '../../../test-utils/msw-capture.js'
import { setConfig } from '../../../test-utils/set-config.js'
import { setupMswServer } from '../../../test-utils/setup-msw-server.js'

vi.mock('../../plugins/cookies.js', () => ({
  cookies: {
    name: 'cookie-policy',
    register() {}
  }
}))

const mswServer = setupMswServer()

/**
 * Stubs the backend's health check.
 * @param {() => Response} respond - how it answers
 * @returns {import('../../../test-utils/msw-capture.js').CapturedRequest[]} the requests received
 */
const stubBackendHealth = (respond) =>
  captureRequests({
    mswServer,
    method: 'get',
    url: `${config.get('backend.apiUrl')}/health`,
    respond
  })
const reachable = () => HttpResponse.json({ message: 'success' })
const unreachable = () => HttpResponse.error()

describe('#startServer', () => {
  let createServerSpy
  let hapiServerSpy
  let originalPort

  beforeAll(() => {
    originalPort = config.get('port')
    config.set('port', 3097)

    createServerSpy = vi.spyOn(createServerImport, 'createServer')
    hapiServerSpy = vi.spyOn(hapi, 'server')
  })

  afterAll(() => {
    config.set('port', originalPort)
  })

  describe('When server starts', () => {
    let server

    afterAll(async () => {
      await server.stop({ timeout: 0 })
    })

    it('Should start up server as expected', async () => {
      stubBackendHealth(reachable)

      server = await startServerImport.startServer()

      expect(createServerSpy).toHaveBeenCalled()
      expect(hapiServerSpy).toHaveBeenCalled()

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/health'
      })

      expect(result).toEqual({ message: 'success' })
      expect(statusCode).toBe(200)
    })
  })

  describe('When server start fails', () => {
    it('Should log failed startup message', async () => {
      createServerSpy.mockRejectedValue(new Error('Server failed to start'))

      await expect(startServerImport.startServer()).rejects.toThrow(
        'Server failed to start'
      )
    })
  })
})

describe('#checkBackendConnectivity', () => {
  let checkBackendConnectivity
  const mockLogger = { info: vi.fn(), error: vi.fn(), warn: vi.fn() }

  beforeAll(async () => {
    const mod = await import('./start-server.js')
    checkBackendConnectivity = mod.checkBackendConnectivity
  })

  it('Should log success when backend is reachable', async () => {
    stubBackendHealth(reachable)

    await checkBackendConnectivity(mockLogger)

    expect(mockLogger.info).toHaveBeenCalledWith(
      { event: { action: 'backend-config' } },
      expect.stringContaining('Backend configuration')
    )
    expect(mockLogger.info).toHaveBeenCalledWith(
      { event: { action: 'backend-health-check' } },
      expect.stringContaining('Backend is reachable')
    )
    expect(mockLogger.error).not.toHaveBeenCalled()
  })

  it('Should warn and continue when ignore errors flag is set', async () => {
    stubBackendHealth(unreachable)

    setConfig({ 'backend.optional': true })

    await checkBackendConnectivity(mockLogger)

    expect(mockLogger.error).toHaveBeenCalledWith(
      expect.any(Error),
      expect.stringContaining('Backend connectivity check failed')
    )
    expect(mockLogger.warn).toHaveBeenCalledWith(
      { event: { action: 'backend-health-check', reason: 'backend-optional' } },
      expect.stringContaining('NRF_BACKEND_OPTIONAL')
    )
  })

  it('Should throw when backend is unreachable', async () => {
    stubBackendHealth(unreachable)

    await expect(checkBackendConnectivity(mockLogger)).rejects.toThrow(
      'Backend is not reachable'
    )

    expect(mockLogger.info).toHaveBeenCalledWith(
      { event: { action: 'backend-config' } },
      expect.stringContaining('Backend configuration')
    )
    expect(mockLogger.error).toHaveBeenCalledWith(
      expect.any(Error),
      expect.stringContaining('Backend connectivity check failed')
    )
    expect(mockLogger.error).toHaveBeenCalledWith(
      expect.any(Error),
      expect.stringContaining('message: Client request error')
    )
  })
})
