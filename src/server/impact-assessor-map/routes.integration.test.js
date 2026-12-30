import { describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { config } from '../../config/config.js'
import {
  aerialCaching,
  noStoreHeader,
  edpTileCaching
} from '../../test-utils/fixtures/cache-control.js'
import { aerialTilePath } from '../../test-utils/fixtures/map-tiles.js'
import { clearTileCache } from '../common/services/tile-cache.js'
import { publishMapTile, requestMapTile } from '../../test-utils/map-tiles.js'
import { setupMswServer } from '../../test-utils/setup-msw-server.js'
import { setupTestServer } from '../../test-utils/setup-test-server.js'
import { setupTileCache } from '../../test-utils/setup-tile-cache.js'

const getServer = setupTestServer()
const mswServer = setupMswServer()
setupTileCache()

describe('impact assessor map cache headers sent to the browser', () => {
  it.each([
    [
      'aerial imagery',
      aerialTilePath,
      { 'x-aerial-proxy-tile': 'hit' },
      aerialCaching
    ],
    [
      'an EDP boundary tile',
      'tiles/edp_boundaries/7/1/2.mvt',
      {},
      edpTileCaching
    ]
  ])(
    'lets the browser cache %s for the expected time',
    async (_description, path, headers, expected) => {
      mswServer.use(
        http.get(
          `${config.get('impactAssessor.baseUrl')}/${path}`,
          () => new HttpResponse('tile', { headers })
        )
      )

      const response = await requestMapTile({ server: getServer(), path })

      expect(response.statusCode).toBe(200)
      expect(response.headers['cache-control']).toBe(expected)
    }
  )

  it.each([
    [
      'the impact assessor rejects the zoom level',
      'tiles/edp_boundaries/30/1/2.mvt',
      // impact assessor GET /tiles/{layer}/{z}/{x}/{y}.mvt
      () =>
        HttpResponse.json(
          { detail: 'Zoom level 30 is outside the allowed range [0, 22]' },
          { status: 400 }
        ),
      400
    ],
    [
      'aerial imagery is not configured',
      'aerial_proxy/12/2045/1363',
      // impact assessor GET /aerial_proxy/{z}/{x}/{y}
      () =>
        HttpResponse.json(
          { detail: 'Aerial proxy not configured' },
          { status: 502 }
        ),
      502
    ],
    [
      'the impact assessor cannot be reached',
      'tiles/edp_boundaries/7/1/3.mvt',
      () => HttpResponse.error(),
      502
    ]
  ])(
    'does not let the browser cache the error when %s',
    async (_description, path, respond, expectedStatus) => {
      mswServer.use(
        http.get(`${config.get('impactAssessor.baseUrl')}/${path}`, respond)
      )

      const response = await requestMapTile({ server: getServer(), path })

      expect(response.statusCode).toBe(expectedStatus)
      expect(response.headers['cache-control']).toBe(noStoreHeader)
    }
  )
})

describe('checking an EDP tile the browser already has', () => {
  const path = 'tiles/edp_boundaries/7/1/4.mvt'

  it.each([
    ['a tile with boundaries', 'old boundary', 200],
    ['an empty tile', '', 204]
  ])(
    'sends no body when %s has not changed',
    async (_description, body, firstStatus) => {
      const upstreamCalls = publishMapTile({ mswServer, path, body })
      const server = getServer()
      const first = await requestMapTile({ server, path })

      const second = await requestMapTile({
        server,
        path,
        headers: { 'if-none-match': first.headers.etag }
      })

      expect(first.statusCode).toBe(firstStatus)
      expect(second.statusCode).toBe(304)
      expect(second.payload).toBe('')
      expect(second.headers.etag).toBe(first.headers.etag)
      expect(second.headers['cache-control']).toBe(edpTileCaching)
      expect(upstreamCalls).toHaveBeenCalledTimes(1)
    }
  )

  it('sends the new tile once new data is published and Redis is cleared', async () => {
    const server = getServer()
    publishMapTile({ mswServer, path, body: 'old boundary' })
    const first = await requestMapTile({ server, path })
    publishMapTile({ mswServer, path, body: 'new boundary' })
    await clearTileCache()

    const second = await requestMapTile({
      server,
      path,
      headers: { 'if-none-match': first.headers.etag }
    })

    expect(second.statusCode).toBe(200)
    expect(second.payload).toBe('new boundary')
    expect(second.headers.etag).not.toBe(first.headers.etag)
  })
})
