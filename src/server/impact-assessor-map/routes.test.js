import { describe, expect, it, vi } from 'vitest'
import { http, HttpResponse } from 'msw'
import { config } from '../../config/config.js'
import {
  aerialCaching,
  noStoreHeader,
  edpTileCaching,
  upstreamPublicOneHour
} from '../../test-utils/fixtures/cache-control.js'
import {
  aerialOutcomeHeader,
  aerialTilePath,
  jpegBytes,
  pngBytes,
  uncachedAerialTilePath
} from '../../test-utils/fixtures/map-tiles.js'
import { createLogger } from '../common/helpers/logging/logger.js'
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
      { [aerialOutcomeHeader]: 'hit' },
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
      publishMapTile({ mswServer, path, body: 'tile', headers })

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

describe('keeping tiles in Redis', () => {
  const edpTilePath = 'tiles/edp_boundaries/7/1/5.mvt'

  it.each([
    ['an EDP tile', edpTilePath, Buffer.from('boundary'), {}],
    [
      'aerial imagery',
      aerialTilePath,
      jpegBytes,
      { [aerialOutcomeHeader]: 'hit' }
    ]
  ])(
    'asks the impact assessor once for %s',
    async (_description, path, body, headers) => {
      const upstreamCalls = publishMapTile({ mswServer, path, body, headers })
      const server = getServer()

      const first = await requestMapTile({ server, path })
      const second = await requestMapTile({ server, path })

      expect(first.rawPayload).toEqual(body)
      expect(second.rawPayload).toEqual(body)
      expect(second.headers['content-type']).toBe(first.headers['content-type'])
      expect(upstreamCalls).toHaveBeenCalledTimes(1)
    }
  )

  it.each([
    ['a missing imagery placeholder', aerialTilePath, 'missing'],
    ['a failed imagery placeholder', aerialTilePath, 'upstream-error'],
    ['imagery too deep to keep', uncachedAerialTilePath, 'hit']
  ])(
    'asks the impact assessor every time for %s',
    async (_description, path, outcome) => {
      const upstreamCalls = publishMapTile({
        mswServer,
        path,
        body: pngBytes,
        headers: { [aerialOutcomeHeader]: outcome }
      })
      const server = getServer()

      await requestMapTile({ server, path })
      const second = await requestMapTile({ server, path })

      expect(second.headers[aerialOutcomeHeader]).toBe(outcome)
      expect(upstreamCalls).toHaveBeenCalledTimes(2)
    }
  )

  it('does not keep imagery with no outcome header', async () => {
    const path = aerialTilePath
    const upstreamCalls = publishMapTile({ mswServer, path, body: pngBytes })
    const server = getServer()

    await requestMapTile({ server, path })
    await requestMapTile({ server, path })

    expect(upstreamCalls).toHaveBeenCalledTimes(2)
  })

  it('does not keep an error', async () => {
    const path = edpTilePath
    mswServer.use(
      http.get(
        `${config.get('impactAssessor.baseUrl')}/${path}`,
        // What the impact assessor sends for an unhandled error on any endpoint
        () => new HttpResponse('Internal Server Error', { status: 500 })
      )
    )
    const server = getServer()
    const failed = await requestMapTile({ server, path })
    publishMapTile({ mswServer, path, body: 'boundary' })

    const retried = await requestMapTile({ server, path })

    expect(failed.statusCode).toBe(500)
    expect(failed.payload).toBe('Internal Server Error')
    expect(retried.statusCode).toBe(200)
    expect(retried.payload).toBe('boundary')
  })

  it('passes on the query string but keeps one copy per tile', async () => {
    const upstreamUrl = vi.fn()
    mswServer.use(
      http.get(
        `${config.get('impactAssessor.baseUrl')}/${edpTilePath}`,
        ({ request }) => {
          upstreamUrl(new URL(request.url).search)
          return new HttpResponse('boundary')
        }
      )
    )
    const server = getServer()

    await requestMapTile({ server, path: `${edpTilePath}?variant=full` })
    await requestMapTile({ server, path: edpTilePath })

    expect(upstreamUrl.mock.calls).toEqual([['?variant=full']])
  })
})

describe('other impact assessor responses', () => {
  it('passes on the body and headers', async () => {
    const path = 'tiles/lpa_boundaries/7/1/2.mvt'
    publishMapTile({
      mswServer,
      path,
      body: 'lpa boundary',
      headers: {
        'content-type': 'application/vnd.mapbox-vector-tile',
        'cache-control': upstreamPublicOneHour
      }
    })

    const response = await requestMapTile({ server: getServer(), path })

    expect(response.payload).toBe('lpa boundary')
    expect(response.headers['content-type']).toBe(
      'application/vnd.mapbox-vector-tile'
    )
    expect(response.headers['cache-control']).toBe(upstreamPublicOneHour)
    expect(response.headers).not.toHaveProperty(aerialOutcomeHeader)
  })

  it('logs which tile failed when the impact assessor cannot be reached', async () => {
    const logError = vi.spyOn(createLogger(), 'error')
    const path = 'tiles/edp_boundaries/7/1/6.mvt'
    mswServer.use(
      http.get(`${config.get('impactAssessor.baseUrl')}/${path}`, () =>
        HttpResponse.error()
      )
    )

    const response = await requestMapTile({ server: getServer(), path })

    expect(response.payload).toBe('Impact assessor tile request failed')
    expect(logError).toHaveBeenCalledWith(
      expect.any(Error),
      `Impact assessor proxy error for ${path}`
    )
  })
})
