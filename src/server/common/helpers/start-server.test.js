import { vi } from 'vitest'

import hapi from '@hapi/hapi'
import Wreck from '@hapi/wreck'
import { config } from '../../../config/config.js'
import * as createServerImport from '../../server.js'
import * as startServerImport from './start-server.js'

vi.mock('../../plugins/cookies.js', () => ({
  cookies: {
    name: 'cookie-policy',
    register() {}
  }
}))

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
      const wreckSpy = vi
        .spyOn(Wreck, 'get')
        .mockResolvedValue({ payload: { message: 'success' } })

      server = await startServerImport.startServer()

      expect(createServerSpy).toHaveBeenCalled()
      expect(hapiServerSpy).toHaveBeenCalled()

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/health'
      })

      expect(result).toEqual({ message: 'success' })
      expect(statusCode).toBe(200)

      wreckSpy.mockRestore()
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
    const wreckSpy = vi
      .spyOn(Wreck, 'get')
      .mockResolvedValue({ payload: { message: 'success' } })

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

    wreckSpy.mockRestore()
  })

  it('Should warn and continue when ignore errors flag is set', async () => {
    const wreckSpy = vi
      .spyOn(Wreck, 'get')
      .mockRejectedValue(new Error('ECONNREFUSED'))

    const { config } = await import('../../../config/config.js')
    config.set('backend.optional', true)

    await checkBackendConnectivity(mockLogger)

    expect(mockLogger.error).toHaveBeenCalledWith(
      expect.any(Error),
      expect.stringContaining('Backend connectivity check failed')
    )
    expect(mockLogger.warn).toHaveBeenCalledWith(
      { event: { action: 'backend-health-check', reason: 'backend-optional' } },
      expect.stringContaining('NRF_BACKEND_OPTIONAL')
    )

    config.set('backend.optional', false)
    wreckSpy.mockRestore()
  })

  it('Should throw when backend is unreachable', async () => {
    const wreckSpy = vi
      .spyOn(Wreck, 'get')
      .mockRejectedValue(new Error('ECONNREFUSED'))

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
      expect.stringContaining('ECONNREFUSED')
    )

    wreckSpy.mockRestore()
  })
})
