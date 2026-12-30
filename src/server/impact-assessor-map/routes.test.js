import { describe, expect, it, vi } from 'vitest'
import { http, HttpResponse } from 'msw'
import { setupMswServer } from '../../test-utils/setup-msw-server.js'
import {
  aerialCaching,
  edpTileCaching
} from '../../test-utils/fixtures/cache-control.js'
import { aerialTilePath } from '../../test-utils/fixtures/map-tiles.js'

const mockLogger = vi.hoisted(() => ({
  debug: vi.fn(),
  info: vi.fn(),
  error: vi.fn()
}))

vi.mock('../common/helpers/logging/logger.js', () => ({
  createLogger: () => mockLogger
}))

const impactAssessorBaseUrl = 'http://localhost:8085'

vi.mock('../../config/config.js', () => ({
  config: {
    get: vi.fn((key) => {
      if (key === 'map.tileCacheControlMaxAge') {
        return 300
      }
      if (key === 'map.aerialTileCacheControlMaxAge') {
        return 2592000
      }
      if (key === 'map.aerialStaleWhileRevalidateSeconds') {
        return 2592000
      }
      if (key === 'impactAssessor.baseUrl') {
        return impactAssessorBaseUrl
      }
      if (key === 'tracing.header') {
        return 'x-cdp-request-id'
      }
      if (key === 'impactAssessor.apiKey') {
        return ''
      }
      return null
    })
  }
}))

const isAerial = (path) => /^aerial_proxy\//.test(path)
const isCacheableAerial = (path) => /^aerial_proxy\/(8|9|1[0-4])\//.test(path)

vi.mock('../common/services/tile-cache.js', () => ({
  getCachedTile: vi.fn(),
  setCachedTile: vi.fn(),
  isAerialTilePath: vi.fn(isAerial),
  isCacheableTilePath: vi.fn(
    (path) => /\.mvt$/.test(path) || isCacheableAerial(path)
  )
}))

const mswServer = setupMswServer()

const { default: routes, routePath } = await import('./routes.js')
const { getCachedTile, setCachedTile } =
  await import('../common/services/tile-cache.js')

const handler = routes[0].handler
const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const jpegBytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])

function createMockRequest({ path = '', query = {} } = {}) {
  return {
    params: { path },
    query
  }
}

function createMockH() {
  const response = {
    type: vi.fn().mockReturnThis(),
    header: vi.fn().mockReturnThis(),
    etag: vi.fn().mockReturnThis(),
    code: vi.fn().mockReturnThis()
  }

  return {
    response: vi.fn().mockReturnValue(response),
    _response: response
  }
}

describe('impact-assessor-map routes', () => {
  it('exports expected route configuration', () => {
    expect(routePath).toBe('/impact-assessor-map')
    expect(routes[0].method).toBe('GET')
    expect(routes[0].path).toBe('/impact-assessor-map/{path*}')
    expect(routes[0].options.auth).toBe(false)
  })

  it('proxies non-tile responses with upstream headers', async () => {
    mswServer.use(
      http.get(`${impactAssessorBaseUrl}/boundary-validation`, () => {
        return new HttpResponse(Buffer.from('tile-binary'), {
          headers: {
            'content-type': 'application/x-protobuf',
            'cache-control': 'max-age=600'
          }
        })
      })
    )

    const request = createMockRequest({
      path: 'boundary-validation',
      query: { token: 'abc', v: '1' }
    })
    const h = createMockH()

    await handler(request, h)

    expect(getCachedTile).not.toHaveBeenCalled()
    expect(h.response).toHaveBeenCalledWith(expect.any(Buffer))
    expect(h._response.type).toHaveBeenCalledWith('application/x-protobuf')
    expect(h._response.header).toHaveBeenCalledWith(
      'cache-control',
      'max-age=600'
    )
    expect(h._response.header).not.toHaveBeenCalledWith(
      'x-aerial-proxy-tile',
      expect.anything()
    )
  })

  it('serves a cached tile without calling upstream', async () => {
    const cached = Buffer.from('cached-tile')
    vi.mocked(getCachedTile).mockResolvedValue(cached)

    const h = createMockH()
    await handler(createMockRequest({ path: 'tiles/edp/7/1/2.mvt' }), h)

    expect(h.response).toHaveBeenCalledWith(cached)
    expect(h._response.type).toHaveBeenCalledWith(
      'application/vnd.mapbox-vector-tile'
    )
    expect(h._response.header).toHaveBeenCalledWith(
      'cache-control',
      edpTileCaching
    )
  })

  it('fetches, caches and labels a tile on cache miss', async () => {
    vi.mocked(getCachedTile).mockResolvedValue(null)
    mswServer.use(
      http.get(
        `${impactAssessorBaseUrl}/tiles/edp/7/1/2.mvt`,
        () => new HttpResponse(Buffer.from('fresh-tile'))
      )
    )

    const h = createMockH()
    await handler(createMockRequest({ path: 'tiles/edp/7/1/2.mvt' }), h)

    expect(setCachedTile).toHaveBeenCalledWith(
      'tiles/edp/7/1/2.mvt',
      expect.any(Buffer)
    )
    expect(h._response.type).toHaveBeenCalledWith(
      'application/vnd.mapbox-vector-tile'
    )
    expect(h._response.header).toHaveBeenCalledWith(
      'cache-control',
      edpTileCaching
    )
  })

  it('keys the cache on the tile path only, ignoring query params', async () => {
    vi.mocked(getCachedTile).mockResolvedValue(null)
    let capturedUrl
    mswServer.use(
      http.get(
        `${impactAssessorBaseUrl}/tiles/edp/7/1/2.mvt`,
        ({ request: req }) => {
          capturedUrl = new URL(req.url)
          return new HttpResponse(Buffer.from('fresh-tile'))
        }
      )
    )

    const h = createMockH()
    const request = createMockRequest({
      path: 'tiles/edp/7/1/2.mvt',
      query: { token: 'abc', variant: 'full' }
    })
    await handler(request, h)

    expect(capturedUrl.searchParams.get('token')).toBe('abc')
    expect(capturedUrl.searchParams.get('variant')).toBe('full')
    expect(getCachedTile).toHaveBeenCalledWith('tiles/edp/7/1/2.mvt')
    expect(setCachedTile).toHaveBeenCalledWith(
      'tiles/edp/7/1/2.mvt',
      expect.any(Buffer)
    )
  })

  it('does not cache non-OK tile responses', async () => {
    vi.mocked(getCachedTile).mockResolvedValue(null)
    mswServer.use(
      http.get(
        `${impactAssessorBaseUrl}/tiles/edp/7/1/2.mvt`,
        () => new HttpResponse('missing', { status: 404 })
      )
    )

    const h = createMockH()
    await handler(createMockRequest({ path: 'tiles/edp/7/1/2.mvt' }), h)

    expect(setCachedTile).not.toHaveBeenCalled()
    expect(h._response.code).toHaveBeenCalledWith(404)
  })

  it('uses defaults when upstream headers are absent', async () => {
    mswServer.use(
      http.get(
        impactAssessorBaseUrl,
        () => new HttpResponse(Buffer.from('default-headers'))
      )
    )

    const h = createMockH()
    await handler(createMockRequest(), h)

    expect(h._response.type).toHaveBeenCalledWith('')
    expect(h._response.header).toHaveBeenCalledWith('cache-control', 'no-cache')
  })

  it('passes through non-OK upstream status and body', async () => {
    mswServer.use(
      http.get(
        `${impactAssessorBaseUrl}/missing/path`,
        () => new HttpResponse('missing', { status: 404 })
      )
    )

    const h = createMockH()
    await handler(createMockRequest({ path: 'missing/path' }), h)

    expect(h.response).toHaveBeenCalledWith(expect.any(Buffer))
    expect(h._response.code).toHaveBeenCalledWith(404)
  })

  it('returns bad gateway and logs network errors', async () => {
    mswServer.use(
      http.get(`${impactAssessorBaseUrl}/tiles/fail.mvt`, () =>
        HttpResponse.error()
      )
    )

    const h = createMockH()
    await handler(createMockRequest({ path: 'tiles/fail.mvt' }), h)

    expect(h.response).toHaveBeenCalledWith(
      'Impact assessor tile request failed'
    )
    expect(h._response.code).toHaveBeenCalledWith(502)
    expect(mockLogger.error).toHaveBeenCalledWith(
      expect.any(Error),
      'Impact assessor proxy error for tiles/fail.mvt'
    )
  })

  describe('aerial tiles', () => {
    it('serves a cached JPEG tile without calling upstream', async () => {
      vi.mocked(getCachedTile).mockResolvedValue(jpegBytes)

      const h = createMockH()
      await handler(createMockRequest({ path: aerialTilePath }), h)

      expect(getCachedTile).toHaveBeenCalledWith(aerialTilePath)
      expect(h.response).toHaveBeenCalledWith(jpegBytes)
      expect(h._response.type).toHaveBeenCalledWith('image/jpeg')
      expect(h._response.header).toHaveBeenCalledWith(
        'cache-control',
        aerialCaching
      )
    })

    it('detects a cached PNG tile from its magic bytes', async () => {
      vi.mocked(getCachedTile).mockResolvedValue(pngBytes)

      const h = createMockH()
      await handler(createMockRequest({ path: aerialTilePath }), h)

      expect(h._response.type).toHaveBeenCalledWith('image/png')
    })

    it('caches an upstream hit and labels it with the sniffed type', async () => {
      vi.mocked(getCachedTile).mockResolvedValue(null)
      mswServer.use(
        http.get(
          `${impactAssessorBaseUrl}/${aerialTilePath}`,
          () =>
            new HttpResponse(jpegBytes, {
              headers: {
                'content-type': 'image/jpeg',
                'x-aerial-proxy-tile': 'hit'
              }
            })
        )
      )

      const h = createMockH()
      await handler(createMockRequest({ path: aerialTilePath }), h)

      expect(setCachedTile).toHaveBeenCalledWith(
        aerialTilePath,
        expect.any(Buffer)
      )
      expect(h._response.type).toHaveBeenCalledWith('image/jpeg')
      expect(h._response.header).toHaveBeenCalledWith(
        'cache-control',
        aerialCaching
      )
    })

    it.each(['missing', 'upstream-error'])(
      'does not cache the %s placeholder and keeps upstream headers',
      async (outcome) => {
        vi.mocked(getCachedTile).mockResolvedValue(null)
        mswServer.use(
          http.get(
            `${impactAssessorBaseUrl}/${aerialTilePath}`,
            () =>
              new HttpResponse(pngBytes, {
                headers: {
                  'content-type': 'image/png',
                  'cache-control': 'private, max-age=60',
                  'x-aerial-proxy-tile': outcome
                }
              })
          )
        )

        const h = createMockH()
        await handler(createMockRequest({ path: aerialTilePath }), h)

        expect(setCachedTile).not.toHaveBeenCalled()
        expect(h._response.type).toHaveBeenCalledWith('image/png')
        expect(h._response.header).toHaveBeenCalledWith(
          'cache-control',
          'private, max-age=60'
        )
        expect(h._response.header).toHaveBeenCalledWith(
          'x-aerial-proxy-tile',
          outcome
        )
      }
    )

    it('serves an out-of-range zoom uncached with the aerial max-age', async () => {
      const uncachedZoomPath = 'aerial_proxy/15/16367/10896'
      mswServer.use(
        http.get(
          `${impactAssessorBaseUrl}/${uncachedZoomPath}`,
          () =>
            new HttpResponse(jpegBytes, {
              headers: {
                'content-type': 'image/jpeg',
                'cache-control': 'private, max-age=60',
                'x-aerial-proxy-tile': 'hit'
              }
            })
        )
      )

      const h = createMockH()
      await handler(createMockRequest({ path: uncachedZoomPath }), h)

      expect(getCachedTile).not.toHaveBeenCalled()
      expect(setCachedTile).not.toHaveBeenCalled()
      expect(h._response.header).toHaveBeenCalledWith(
        'cache-control',
        aerialCaching
      )
    })

    it('does not cache a response with no outcome header', async () => {
      vi.mocked(getCachedTile).mockResolvedValue(null)
      mswServer.use(
        http.get(
          `${impactAssessorBaseUrl}/${aerialTilePath}`,
          () =>
            new HttpResponse(pngBytes, {
              headers: { 'content-type': 'image/png' }
            })
        )
      )

      const h = createMockH()
      await handler(createMockRequest({ path: aerialTilePath }), h)

      expect(setCachedTile).not.toHaveBeenCalled()
    })
  })
})
