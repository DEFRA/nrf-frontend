import { describe, it, expect, vi } from 'vitest'
import { HttpResponse } from 'msw'
import { captureRequests } from '../../../test-utils/msw-capture.js'
import { setupMswServer } from '../../../test-utils/setup-msw-server.js'
import { getMapTile, recalculateLevy } from './nrf-impact-assessor.js'
import { mockRecalculateLevy } from '../../../test-utils/mock-recalculate-levy.js'
import { config } from '../../../config/config.js'
import { setConfig } from '../../../test-utils/set-config.js'
import { serviceApiKey } from '../../../test-utils/fixtures/service-api-key.js'
import { recalculatedLevy } from '../../../test-utils/fixtures/levy.js'

const mockLogger = vi.hoisted(() => ({
  debug: vi.fn(),
  error: vi.fn()
}))

vi.mock('../helpers/logging/logger.js', () => ({
  createLogger: () => mockLogger
}))

const mswServer = setupMswServer()

function createMockRequest(query = {}) {
  return { query }
}

describe('getMapTile', () => {
  const baseUrl = config.get('impactAssessor.baseUrl')
  const tilePath = 'tiles/7/1/2.mvt'
  const captureTile = (path = `/${tilePath}`) =>
    captureRequests({
      mswServer,
      method: 'get',
      url: `${baseUrl}${path}`,
      respond: () => HttpResponse.text('a tile')
    })

  it('fetches the upstream URL constructed from path and query', async () => {
    const requests = captureTile()

    await getMapTile(tilePath, createMockRequest({ token: 'abc' }))

    expect(requests[0].url).toBe(`${baseUrl}/${tilePath}?token=abc`)
  })

  it('uses the base URL when path is empty', async () => {
    const requests = captureTile('')

    await getMapTile('', createMockRequest())

    expect(requests).toHaveLength(1)
  })

  it('logs the request path', async () => {
    captureTile()

    await getMapTile(tilePath, createMockRequest())

    expect(mockLogger.debug).toHaveBeenCalledWith(
      { event: { action: 'impact-assessor-proxy' } },
      `Impact assessor proxy request: ${tilePath}`
    )
  })

  it('logs / when path is empty', async () => {
    captureTile('')

    await getMapTile('', createMockRequest())

    expect(mockLogger.debug).toHaveBeenCalledWith(
      { event: { action: 'impact-assessor-proxy' } },
      'Impact assessor proxy request: /'
    )
  })

  it('returns the fetch response', async () => {
    captureTile()

    const response = await getMapTile(tilePath, createMockRequest())

    expect(response.status).toBe(200)
    expect(await response.text()).toBe('a tile')
  })

  it('follows a redirect to the tile', async () => {
    const movedTo = `${baseUrl}/moved.mvt`
    captureTile('/moved.mvt')
    captureRequests({
      mswServer,
      method: 'get',
      url: `${baseUrl}/${tilePath}`,
      respond: () => HttpResponse.redirect(movedTo)
    })

    const response = await getMapTile(tilePath, createMockRequest())

    expect(response.status).toBe(200)
    expect(response.url).toBe(movedTo)
  })

  it('includes the x-api-key header when impactAssessor.apiKey is set', async () => {
    setConfig({ 'impactAssessor.apiKey': serviceApiKey })
    const requests = captureTile()

    await getMapTile(tilePath, createMockRequest())

    expect(requests[0].headers.get('x-api-key')).toBe(serviceApiKey)
  })
})

describe('recalculateLevy', () => {
  const units = 42
  const requestDate = '2026-10-14T09:30:00.000Z'

  it('posts the units and request date to the levy recalculate endpoint', async () => {
    const requests = mockRecalculateLevy(mswServer)

    await recalculateLevy({ units, requestDate })

    expect(requests).toHaveLength(1)
    expect(requests[0].body).toEqual({ units, requestDate })
  })

  it('includes the edpId when given', async () => {
    const requests = mockRecalculateLevy(mswServer)

    await recalculateLevy({ edpId: 2, units, requestDate })

    expect(requests[0].body).toEqual({ edpId: 2, units, requestDate })
  })

  it('sends the x-api-key header when impactAssessor.apiKey is set', async () => {
    setConfig({ 'impactAssessor.apiKey': serviceApiKey })
    const requests = mockRecalculateLevy(mswServer)

    await recalculateLevy({ units, requestDate })

    expect(requests[0].headers['x-api-key']).toBe(serviceApiKey)
  })

  it('returns the recalculated levy', async () => {
    mockRecalculateLevy(mswServer)

    const result = await recalculateLevy({ units, requestDate })

    expect(result).toEqual(recalculatedLevy)
  })

  it.each([400, 404, 422, 500])(
    'logs and throws a 500 when the impact assessor responds with %i',
    async (status) => {
      mockRecalculateLevy(mswServer, { status })

      await expect(
        recalculateLevy({ units, requestDate })
      ).rejects.toMatchObject({ output: { statusCode: 500 } })
      expect(mockLogger.error).toHaveBeenCalledWith(
        expect.any(Error),
        'Levy recalculation request to impact assessor failed'
      )
    }
  )
})
