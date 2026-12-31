import Hapi from '@hapi/hapi'
import { describe, expect, it } from 'vitest'
import {
  aerialCaching,
  upstreamPublicOneHour
} from '../../test-utils/fixtures/cache-control.js'
import {
  aerialOutcomeHeader,
  jpegBytes,
  pngBytes
} from '../../test-utils/fixtures/map-tiles.js'
import { isAerialHit, proxyTile, serveTile } from './tile-response.js'

/**
 * @param {(h: import('@hapi/hapi').ResponseToolkit) => import('@hapi/hapi').ResponseObject} buildResponse
 * @returns {Promise<import('@hapi/hapi').ServerInjectResponse>}
 */
function sendResponse(buildResponse) {
  const server = Hapi.server()
  server.route({
    method: 'GET',
    path: '/',
    handler: (_request, h) => buildResponse(h)
  })
  return server.inject('/')
}

describe('serveTile', () => {
  it.each([
    ['PNG', pngBytes, 'image/png'],
    ['JPEG', jpegBytes, 'image/jpeg']
  ])(
    'labels an aerial %s from its bytes',
    async (_format, payload, contentType) => {
      const { headers, rawPayload } = await sendResponse((h) =>
        serveTile({ h, payload, aerial: true })
      )

      expect(headers['content-type']).toBe(contentType)
      expect(headers.etag).toBeUndefined()
      expect(rawPayload).toEqual(payload)
    }
  )

  it('gives EDP tiles an ETag that changes only with their bytes', async () => {
    const [first, same, changed] = await Promise.all(
      ['old', 'old', 'new'].map((body) =>
        sendResponse((h) =>
          serveTile({ h, payload: Buffer.from(body), aerial: false })
        )
      )
    )

    expect(first.headers['content-type']).toBe(
      'application/vnd.mapbox-vector-tile'
    )
    expect(same.headers.etag).toBe(first.headers.etag)
    expect(changed.headers.etag).not.toBe(first.headers.etag)
  })
})

describe('proxyTile', () => {
  it.each([
    ['real imagery gets our aerial caching', 'hit', aerialCaching],
    [
      'a placeholder keeps the upstream caching',
      'missing',
      upstreamPublicOneHour
    ]
  ])('%s', async (_rule, outcome, expected) => {
    const response = new Response(null, {
      headers: {
        'content-type': 'image/png',
        'cache-control': upstreamPublicOneHour,
        [aerialOutcomeHeader]: outcome
      }
    })

    const { headers } = await sendResponse((h) =>
      proxyTile({ h, payload: pngBytes, response, aerial: true })
    )

    expect(headers['content-type']).toBe('image/png')
    expect(headers['cache-control']).toBe(expected)
    expect(headers[aerialOutcomeHeader]).toBe(outcome)
  })

  it('does not allow caching when upstream sends no headers', async () => {
    const { headers } = await sendResponse((h) =>
      proxyTile({
        h,
        payload: Buffer.from('{}'),
        response: new Response(null),
        aerial: false
      })
    )

    expect(headers['cache-control']).toBe('no-cache')
    expect(headers).not.toHaveProperty(aerialOutcomeHeader)
  })
})

describe('isAerialHit', () => {
  it.each([
    ['counts a hit as real imagery', { [aerialOutcomeHeader]: 'hit' }, true],
    [
      'does not count a missing tile as real imagery',
      { [aerialOutcomeHeader]: 'missing' },
      false
    ],
    ['does not count a response with no outcome as real imagery', {}, false]
  ])('%s', (_rule, headers, expected) => {
    expect(isAerialHit(new Response(null, { headers }))).toBe(expected)
  })
})
