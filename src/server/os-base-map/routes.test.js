import { describe, it, expect, vi } from 'vitest'
import { http, HttpResponse } from 'msw'
import { setupMswServer } from '../../test-utils/setup-msw-server.js'
import {
  oneDayCaching,
  oneHourCaching,
  upstreamOneHour
} from '../../test-utils/fixtures/cache-control.js'
import {
  osBaseUrl,
  osSpriteImagePath,
  osStylesPath,
  osTilePath
} from '../../test-utils/fixtures/map-tiles.js'

vi.mock('../../config/config.js', () => ({
  config: {
    get: vi.fn((key) => {
      if (key === 'map.osApiKey') return 'test-api-key'
      if (key === 'map.osTileCacheControlMaxAge') return 86400
      if (key === 'map.osStaleWhileRevalidateSeconds') return 604800
      return null
    })
  }
}))

const mockLogger = vi.hoisted(() => ({
  debug: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
  warn: vi.fn()
}))

vi.mock('../common/helpers/logging/logger.js', () => ({
  createLogger: () => mockLogger
}))

const cacheControlHeader = 'cache-control'

const server = setupMswServer()

const { default: routes } = await import('./routes.js')

const handler = routes[0].handler

function createMockRequest({ path = '', query = {} } = {}) {
  return {
    params: { path },
    query,
    headers: {},
    server: { info: { protocol: 'http' } },
    info: { host: 'localhost:3000' }
  }
}

function createMockH() {
  const response = {
    type: vi.fn().mockReturnThis(),
    header: vi.fn().mockReturnThis(),
    code: vi.fn().mockReturnThis()
  }
  return {
    response: vi.fn().mockReturnValue(response),
    _response: response
  }
}

describe('os-base-map proxy routes', () => {
  describe('route config', () => {
    it('should define a GET route at /os-base-map/{path*}', () => {
      expect(routes[0].method).toBe('GET')
      expect(routes[0].path).toBe('/os-base-map/{path*}')
    })

    it('should not require auth', () => {
      expect(routes[0].options.auth).toBe(false)
    })
  })

  describe('JSON responses (map style, TileJSON)', () => {
    it('should proxy map style requests and rewrite Ordnance Survey URLs', async () => {
      const osMapStyleBody = {
        sources: {
          osVectorTiles: {
            url: `${osBaseUrl}?key=test-api-key&srs=3857`
          }
        },
        sprite: `${osBaseUrl}/resources/sprites/sprite?key=test-api-key&srs=3857`,
        glyphs: `${osBaseUrl}/resources/fonts/{fontstack}/{range}.pbf?key=test-api-key&srs=3857`
      }

      server.use(
        http.get(`${osBaseUrl}/${osStylesPath}`, () =>
          HttpResponse.json(osMapStyleBody, {
            headers: {
              'content-type': 'application/json',
              'cache-control': upstreamOneHour
            }
          })
        )
      )

      const request = createMockRequest({ path: osStylesPath })
      const h = createMockH()

      await handler(request, h)

      const responseBody = h.response.mock.calls[0][0]
      expect(responseBody).toContain('http://localhost:3000/os-base-map')
      expect(responseBody).not.toContain('api.os.uk')
      expect(responseBody).not.toContain('test-api-key')
      expect(h._response.type).toHaveBeenCalledWith('application/json')
      expect(h._response.header).toHaveBeenCalledWith(
        cacheControlHeader,
        oneHourCaching
      )
    })

    it('should proxy TileJSON at the root path', async () => {
      const tileJson = {
        tiles: [`${osBaseUrl}/tile/{z}/{y}/{x}.pbf?key=test-api-key&srs=3857`]
      }

      server.use(
        http.get(osBaseUrl, () =>
          HttpResponse.json(tileJson, {
            headers: { 'content-type': 'application/json' }
          })
        )
      )

      const request = createMockRequest()
      const h = createMockH()

      await handler(request, h)

      const responseBody = h.response.mock.calls[0][0]
      expect(responseBody).toContain(
        'http://localhost:3000/os-base-map/tile/{z}/{y}/{x}.pbf'
      )
    })

    it('should use x-forwarded-proto when present', async () => {
      server.use(
        http.get(`${osBaseUrl}/${osStylesPath}`, () =>
          HttpResponse.json({
            url: `${osBaseUrl}?key=test-api-key&srs=3857`
          })
        )
      )

      const request = createMockRequest({ path: osStylesPath })
      request.headers['x-forwarded-proto'] = 'https'
      const h = createMockH()

      await handler(request, h)

      const responseBody = h.response.mock.calls[0][0]
      expect(responseBody).toContain('https://localhost:3000/os-base-map')
    })
  })

  describe('binary responses (tiles, sprites)', () => {
    it('should proxy .pbf tiles as binary', async () => {
      const tileData = new Uint8Array([0x1a, 0x02, 0x03])

      server.use(
        http.get(
          `${osBaseUrl}/${osTilePath}`,
          () =>
            new HttpResponse(tileData, {
              headers: {
                'content-type': 'application/octet-stream',
                'cache-control': 'max-age=7200'
              }
            })
        )
      )

      const request = createMockRequest({ path: osTilePath })
      const h = createMockH()

      await handler(request, h)

      expect(h.response).toHaveBeenCalled()
      expect(h._response.type).toHaveBeenCalledWith('application/octet-stream')
      expect(h._response.header).toHaveBeenCalledWith(
        cacheControlHeader,
        'private, max-age=7200, stale-while-revalidate=604800'
      )
    })

    it('should proxy .png sprites as binary and keep an upstream no-cache uncached', async () => {
      server.use(
        http.get(
          `${osBaseUrl}/${osSpriteImagePath}`,
          () =>
            new HttpResponse(new Uint8Array([0x89, 0x50, 0x4e, 0x47]), {
              headers: {
                'content-type': 'image/png',
                'cache-control': 'no-cache'
              }
            })
        )
      )

      const request = createMockRequest({
        path: osSpriteImagePath
      })
      const h = createMockH()

      await handler(request, h)

      expect(h.response).toHaveBeenCalled()
      expect(h._response.type).toHaveBeenCalledWith('image/png')
      expect(h._response.header).toHaveBeenCalledWith(
        cacheControlHeader,
        'no-store'
      )
    })

    it('should use the default caching when Ordnance Survey sends no cache header', async () => {
      server.use(
        http.get(
          `${osBaseUrl}/${osTilePath}`,
          () => new HttpResponse(new Uint8Array([0x1a, 0x02, 0x03]))
        )
      )

      const h = createMockH()
      await handler(createMockRequest({ path: osTilePath }), h)

      expect(h._response.header).toHaveBeenCalledWith(
        cacheControlHeader,
        oneDayCaching
      )
    })
  })

  describe('error handling', () => {
    it('should pass through upstream error status codes', async () => {
      server.use(
        http.get(
          `${osBaseUrl}/tile/15/10706/16499.pbf`,
          () => new HttpResponse('Forbidden', { status: 403 })
        )
      )

      const request = createMockRequest({
        path: 'tile/15/10706/16499.pbf'
      })
      const h = createMockH()

      await handler(request, h)

      const responseBody = h.response.mock.calls[0][0]
      expect(Buffer.isBuffer(responseBody)).toBe(true)
      expect(responseBody.toString()).toBe('Forbidden')
      expect(h._response.code).toHaveBeenCalledWith(403)
    })

    it('should return 502 for network errors', async () => {
      server.use(
        http.get(`${osBaseUrl}/${osStylesPath}`, () => HttpResponse.error())
      )

      const request = createMockRequest({ path: osStylesPath })
      const h = createMockH()

      await handler(request, h)

      expect(h.response).toHaveBeenCalledWith('Map tile request failed')
      expect(h._response.code).toHaveBeenCalledWith(502)
      expect(mockLogger.error).toHaveBeenCalled()
    })
  })

  describe('URL construction', () => {
    it('should append API key and srs=3857 to all requests', async () => {
      let capturedUrl
      server.use(
        http.get(`${osBaseUrl}/${osStylesPath}`, ({ request: req }) => {
          capturedUrl = new URL(req.url)
          return HttpResponse.json({})
        })
      )

      const request = createMockRequest({ path: osStylesPath })
      const h = createMockH()

      await handler(request, h)

      expect(capturedUrl.searchParams.get('key')).toBe('test-api-key')
      expect(capturedUrl.searchParams.get('srs')).toBe('3857')
    })

    it('should forward query parameters from the client', async () => {
      let capturedUrl
      server.use(
        http.get(`${osBaseUrl}/${osStylesPath}`, ({ request: req }) => {
          capturedUrl = new URL(req.url)
          return HttpResponse.json({})
        })
      )

      const request = createMockRequest({
        path: osStylesPath,
        query: { f: 'json' }
      })
      const h = createMockH()

      await handler(request, h)

      expect(capturedUrl.searchParams.get('f')).toBe('json')
    })
  })
})
