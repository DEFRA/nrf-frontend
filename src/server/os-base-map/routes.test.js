import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi
} from 'vitest'
import { http, HttpResponse } from 'msw'
import { config } from '../../config/config.js'
import {
  noStoreHeader,
  oneDayCaching,
  oneHourCaching,
  upstreamOneHour
} from '../../test-utils/fixtures/cache-control.js'
import {
  osApiKey,
  osBaseUrl,
  osSpriteImagePath,
  osStylesPath,
  osTilePath
} from '../../test-utils/fixtures/map-tiles.js'
import { createLogger } from '../common/helpers/logging/logger.js'
import { setupMswServer } from '../../test-utils/setup-msw-server.js'
import { setupTestServer } from '../../test-utils/setup-test-server.js'

const getServer = setupTestServer()
const mswServer = setupMswServer()

const cacheControlHeader = 'cache-control'
const osApiKeySetting = 'map.osApiKey'
const originalApiKey = config.get(osApiKeySetting)

beforeAll(() => config.set(osApiKeySetting, osApiKey))
afterAll(() => config.set(osApiKeySetting, originalApiKey))
afterEach(() => vi.restoreAllMocks())

/**
 * @param {object} [params]
 * @param {string} [params.path]
 * @param {Record<string, string>} [params.headers]
 * @returns {Promise<import('@hapi/hapi').ServerInjectResponse>}
 */
function requestOsMap({ path = '', headers = {} } = {}) {
  return getServer().inject({
    method: 'GET',
    url: `/os-base-map${path && `/${path}`}`,
    headers: { host: 'nrf.example', ...headers }
  })
}

describe('os-base-map cache headers sent to the browser', () => {
  it.each([
    ['a tile with no upstream cache header', { status: 200 }, oneDayCaching],
    [
      'a tile with an upstream lifetime',
      { status: 200, headers: { [cacheControlHeader]: upstreamOneHour } },
      oneHourCaching
    ],
    [
      'a tile Ordnance Survey marks no-cache',
      { status: 200, headers: { [cacheControlHeader]: 'no-cache' } },
      noStoreHeader
    ],
    ['an upstream error', { status: 403 }, noStoreHeader]
  ])(
    'sends the browser caching expected for %s',
    async (_description, init, expected) => {
      mswServer.use(
        http.get(
          `${osBaseUrl}/${osTilePath}`,
          () => new HttpResponse('tile', init)
        )
      )

      const response = await requestOsMap({ path: osTilePath })

      expect(response.statusCode).toBe(init.status)
      expect(response.headers[cacheControlHeader]).toBe(expected)
    }
  )

  it.each([
    ['a glyph range', 'resources/fonts/Arial/0-255.pbf'],
    ['a sprite image', osSpriteImagePath],
    ['a sprite index', 'resources/sprites/sprite.json'],
    ['the map style', osStylesPath]
  ])('lets the browser cache %s', async (_description, path) => {
    mswServer.use(
      http.get(`${osBaseUrl}/${path}`, () => new HttpResponse('{}'))
    )

    const response = await requestOsMap({ path })

    expect(response.statusCode).toBe(200)
    expect(response.headers[cacheControlHeader]).toBe(oneDayCaching)
  })

  it('does not let the browser cache the error when Ordnance Survey cannot be reached', async () => {
    mswServer.use(
      http.get(`${osBaseUrl}/${osTilePath}`, () => HttpResponse.error())
    )

    const response = await requestOsMap({ path: osTilePath })

    expect(response.statusCode).toBe(502)
    expect(response.headers[cacheControlHeader]).toBe(noStoreHeader)
  })
})

describe('os-base-map addresses in JSON responses', () => {
  const upstreamQuery = `?key=${osApiKey}&srs=3857`

  it('points the map style at our proxy without the API key', async () => {
    mswServer.use(
      http.get(`${osBaseUrl}/${osStylesPath}`, () =>
        HttpResponse.json({
          version: 8,
          sources: { osVectorTiles: { url: `${osBaseUrl}${upstreamQuery}` } },
          sprite: `${osBaseUrl}/resources/sprites/sprite${upstreamQuery}`,
          glyphs: `${osBaseUrl}/resources/fonts/{fontstack}/{range}.pbf${upstreamQuery}`
        })
      )
    )

    const response = await requestOsMap({ path: osStylesPath })

    expect(response.headers['content-type']).toContain('application/json')
    expect(JSON.parse(response.payload)).toEqual({
      version: 8,
      sources: {
        osVectorTiles: { url: 'http://nrf.example/os-base-map' }
      },
      sprite: 'http://nrf.example/os-base-map/resources/sprites/sprite',
      glyphs:
        'http://nrf.example/os-base-map/resources/fonts/{fontstack}/{range}.pbf'
    })
  })

  it('uses the protocol the browser used for TileJSON at the root path', async () => {
    mswServer.use(
      http.get(osBaseUrl, () =>
        HttpResponse.json({
          tiles: [`${osBaseUrl}/tile/{z}/{y}/{x}.pbf${upstreamQuery}`]
        })
      )
    )

    const response = await requestOsMap({
      headers: { 'x-forwarded-proto': 'https' }
    })

    expect(JSON.parse(response.payload)).toEqual({
      tiles: ['https://nrf.example/os-base-map/tile/{z}/{y}/{x}.pbf']
    })
  })
})

describe('os-base-map requests to Ordnance Survey', () => {
  it('passes on a tile unchanged', async () => {
    const tile = Buffer.from([0x1a, 0x02, 0x03])
    mswServer.use(
      http.get(
        `${osBaseUrl}/${osTilePath}`,
        () =>
          new HttpResponse(tile, {
            headers: { 'content-type': 'application/octet-stream' }
          })
      )
    )

    const response = await requestOsMap({ path: osTilePath })

    expect(response.rawPayload).toEqual(tile)
    expect(response.headers['content-type']).toBe('application/octet-stream')
  })

  it('adds the API key and projection to the query string', async () => {
    const upstreamQuery = vi.fn()
    mswServer.use(
      http.get(`${osBaseUrl}/${osStylesPath}`, ({ request }) => {
        upstreamQuery(Object.fromEntries(new URL(request.url).searchParams))
        return HttpResponse.json({})
      })
    )

    await requestOsMap({ path: `${osStylesPath}?f=json` })

    expect(upstreamQuery).toHaveBeenCalledWith({
      f: 'json',
      key: osApiKey,
      srs: '3857'
    })
  })

  it('passes on the body of an error', async () => {
    mswServer.use(
      http.get(
        `${osBaseUrl}/${osTilePath}`,
        () => new HttpResponse('Forbidden', { status: 403 })
      )
    )

    const response = await requestOsMap({ path: osTilePath })

    expect(response.statusCode).toBe(403)
    expect(response.payload).toBe('Forbidden')
  })

  it('logs which request failed when Ordnance Survey cannot be reached', async () => {
    const logError = vi.spyOn(createLogger(), 'error')
    mswServer.use(
      http.get(`${osBaseUrl}/${osStylesPath}`, () => HttpResponse.error())
    )

    const response = await requestOsMap({ path: osStylesPath })

    expect(response.payload).toBe('Map tile request failed')
    expect(logError).toHaveBeenCalledWith(
      expect.any(Error),
      expect.stringContaining(`Map proxy error for ${osStylesPath}`)
    )
  })

  // MSW ends a dropped response early instead of failing it, so the failed read
  // is simulated on the response itself.
  it.each([
    ['a tile', osTilePath, 200, 'arrayBuffer'],
    ['the map style', osStylesPath, 200, 'text'],
    ['an error', osTilePath, 403, 'arrayBuffer']
  ])(
    'returns a bad gateway when the connection drops while sending %s',
    async (_description, path, status, readMethod) => {
      const logError = vi.spyOn(createLogger(), 'error')
      const droppedResponse = new HttpResponse('first part', { status })
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(droppedResponse)
      vi.spyOn(droppedResponse, readMethod).mockRejectedValue(
        new TypeError('terminated')
      )

      const response = await requestOsMap({ path })

      expect(response.statusCode).toBe(502)
      expect(response.payload).toBe('Map tile request failed')
      expect(logError).toHaveBeenCalledWith(
        expect.any(Error),
        expect.stringContaining(`Map proxy error for ${path}`)
      )
    }
  )
})
