import { describe, it, expect, vi } from 'vitest'
import { http, HttpResponse, delay } from 'msw'
import { VectorTile } from '@mapbox/vector-tile'
import { PbfReader } from 'pbf'
import { statusCodes } from '../../common/constants/status-codes.js'
import { createLogger } from '../../common/helpers/logging/logger.js'
import { setupTestServer } from '../../../test-utils/setup-test-server.js'
import { setupTileCache } from '../../../test-utils/setup-tile-cache.js'
import { setupMswServer } from '../../../test-utils/setup-msw-server.js'
import { oneDayCaching } from '../../../test-utils/fixtures/cache-control.js'
import { osBaseUrl } from '../../../test-utils/fixtures/map-tiles.js'
import { createVectorTile } from '../../../test-utils/create-vector-tile.js'
import { seaLayerName } from './encode-sea-tile.js'

const extent = 4096
const osTileUrl = `${osBaseUrl}/tile/:z/:y/:x.pbf`
const seaMaskUrl = '/os-base-map/sea-mask/11/1033/670.pbf'
const midAtlanticSeaMaskUrl = '/os-base-map/sea-mask/11/853/647.pbf'
const slowUpstreamMs = 300

const westernHalfIsLand = [
  [
    [0, 0],
    [extent / 2, 0],
    [extent / 2, extent],
    [0, extent],
    [0, 0]
  ]
]

const getServer = setupTestServer()
const mswServer = setupMswServer()
setupTileCache()

function respondWithLandTile() {
  return http.get(osTileUrl, () =>
    HttpResponse.arrayBuffer(
      createVectorTile({ layers: { GB_land: [westernHalfIsLand] }, extent })
    )
  )
}

describe('sea mask tile route', () => {
  it('serves the water side of the requested tile as a vector tile', async () => {
    mswServer.use(respondWithLandTile())

    const response = await getServer().inject({
      method: 'GET',
      url: seaMaskUrl
    })

    expect(response.statusCode).toBe(200)

    const layer = new VectorTile(new PbfReader(response.rawPayload)).layers[
      seaLayerName
    ]
    const xs = layer
      .feature(0)
      .loadGeometry()[0]
      .map((point) => point.x)
    expect(Math.min(...xs)).toBe(extent / 2)
    expect(response.headers['cache-control']).toBe(oneDayCaching)
  })

  it('serves a repeat request without asking Ordnance Survey again', async () => {
    const upstreamRequest = vi.fn()
    mswServer.use(
      http.get(osTileUrl, () => {
        upstreamRequest()
        return HttpResponse.arrayBuffer(
          createVectorTile({ layers: { GB_land: [westernHalfIsLand] }, extent })
        )
      })
    )

    const first = await getServer().inject({ method: 'GET', url: seaMaskUrl })
    const repeat = await getServer().inject({ method: 'GET', url: seaMaskUrl })

    expect(repeat.statusCode).toBe(200)
    expect(repeat.rawPayload).toEqual(first.rawPayload)
    expect(upstreamRequest).toHaveBeenCalledTimes(1)
  })

  it('serves an empty tile rather than an error when Ordnance Survey fails', async () => {
    const logWarning = vi.spyOn(createLogger(), 'warn')
    mswServer.use(
      http.get(osTileUrl, () =>
        HttpResponse.text('upstream down', {
          status: statusCodes.serviceUnavailable
        })
      )
    )

    const response = await getServer().inject({
      method: 'GET',
      url: seaMaskUrl
    })

    expect(response.statusCode).toBe(204)
    expect(response.rawPayload).toHaveLength(0)
    expect(response.headers['cache-control']).toContain('no-store')
    expect(logWarning).toHaveBeenCalledWith(
      expect.anything(),
      'Sea mask upstream tile request failed: 11/1033/670 returned 503'
    )
  })

  it('serves an empty tile when Ordnance Survey is too slow to respond', async () => {
    mswServer.use(
      http.get(osTileUrl, async () => {
        await delay(slowUpstreamMs)
        return HttpResponse.arrayBuffer(
          createVectorTile({ layers: { GB_land: [westernHalfIsLand] }, extent })
        )
      })
    )

    const response = await getServer().inject({
      method: 'GET',
      url: seaMaskUrl
    })

    expect(response.statusCode).toBe(204)
  })

  it('masks a tile far from England as all sea without asking Ordnance Survey', async () => {
    // No handler is registered, so any Ordnance Survey request would fail and
    // the route would fall back to an empty tile.
    const response = await getServer().inject({
      method: 'GET',
      url: midAtlanticSeaMaskUrl
    })

    expect(response.statusCode).toBe(200)
    const layer = new VectorTile(new PbfReader(response.rawPayload)).layers[
      seaLayerName
    ]
    expect(layer.length).toBe(1)
    expect(response.headers['cache-control']).toBe(oneDayCaching)
  })

  it.each([
    ['a zoom beyond the deepest sea mask level', '17/0/0'],
    ['a column that does not exist at its zoom', '1/2/0'],
    ['a row that does not exist at its zoom', '1/0/2'],
    ['a negative column', '11/-1/670'],
    ['a fractional row', '11/1033/670.5'],
    ['a smuggled query string', '11/1033%3Fkey%3Dx/670'],
    ['a smuggled fragment', '11/1033%23/670'],
    ['a non-numeric column', '11/abc/670']
  ])(
    'rejects %s without asking Ordnance Survey',
    async (_description, tile) => {
      const upstreamRequest = vi.fn()
      mswServer.use(
        http.get(osTileUrl, () => {
          upstreamRequest()
          return HttpResponse.arrayBuffer(new ArrayBuffer(0))
        })
      )

      const response = await getServer().inject({
        method: 'GET',
        url: `/os-base-map/sea-mask/${tile}.pbf`
      })

      expect(response.statusCode).toBe(400)
      expect(upstreamRequest).not.toHaveBeenCalled()
    }
  )
})
