import { vi } from 'vitest'
import { http, HttpResponse } from 'msw'
import { config } from '../config/config.js'

/**
 * Makes the impact assessor return this body for a tile.
 *
 * @param {object} params
 * @param {import('msw/node').SetupServer} params.mswServer
 * @param {string} params.path
 * @param {string | Buffer} params.body
 * @param {Record<string, string>} [params.headers]
 * @returns {import('vitest').Mock} called once for each request that reaches
 * the impact assessor
 */
export function publishMapTile({ mswServer, path, body, headers = {} }) {
  const upstreamCalls = vi.fn()
  mswServer.use(
    http.get(`${config.get('impactAssessor.baseUrl')}/${path}`, () => {
      upstreamCalls()
      return new HttpResponse(body, { headers })
    })
  )
  return upstreamCalls
}

/**
 * @param {object} params
 * @param {import('@hapi/hapi').Server} params.server
 * @param {string} params.path
 * @param {Record<string, string>} [params.headers]
 * @returns {Promise<import('@hapi/hapi').ServerInjectResponse>}
 */
export function requestMapTile({ server, path, headers = {} }) {
  return server.inject({
    method: 'GET',
    url: `/impact-assessor-map/${path}`,
    headers
  })
}
