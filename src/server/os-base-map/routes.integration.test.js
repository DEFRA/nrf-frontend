import { describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import {
  noStoreHeader,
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
import { setupMswServer } from '../../test-utils/setup-msw-server.js'
import { setupTestServer } from '../../test-utils/setup-test-server.js'

const getServer = setupTestServer()
const mswServer = setupMswServer()

const cacheControlHeader = 'cache-control'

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

      const response = await getServer().inject({
        method: 'GET',
        url: `/os-base-map/${osTilePath}`
      })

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

    const response = await getServer().inject({
      method: 'GET',
      url: `/os-base-map/${path}`
    })

    expect(response.statusCode).toBe(200)
    expect(response.headers[cacheControlHeader]).toBe(oneDayCaching)
  })

  it('does not let the browser cache the error when Ordnance Survey cannot be reached', async () => {
    mswServer.use(
      http.get(`${osBaseUrl}/${osTilePath}`, () => HttpResponse.error())
    )

    const response = await getServer().inject({
      method: 'GET',
      url: `/os-base-map/${osTilePath}`
    })

    expect(response.statusCode).toBe(502)
    expect(response.headers[cacheControlHeader]).toBe(noStoreHeader)
  })
})
