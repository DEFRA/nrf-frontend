import { http, HttpResponse } from 'msw'
import { config } from '../config/config.js'
import { submitForm } from './submit-form.js'
import { drawnPolygon } from './fixtures/boundary-map-geojson.js'

/**
 * Checks a drawn boundary, with the backend's boundary check stubbed to return
 * the given result, then saves it: the save stores the checked result held in
 * session, as the draw page's Save and continue does.
 * @param {object} params
 * @param {import('@hapi/hapi').Server} params.server
 * @param {import('msw/node').SetupServerApi} params.mswServer - the test file's MSW server, from setupMswServer
 * @param {string} params.drawBoundaryPath - the draw page whose check and save endpoints to call, e.g. '/quote/draw-boundary'
 * @param {import('../server/common/types/boundary.js').BoundaryCheck} params.boundaryGeojson - what the boundary check returns
 * @param {string} [params.cookie]
 * @param {string} [params.query] - the save request's query string, e.g. '?change=true'
 * @param {Record<string, unknown>} [params.formData] - what the browser posts to the save, by default nothing
 * @returns {Promise<import('./get-response-and-cookie.js').ResponseWithCookie>} the save response and the session cookie after it
 */
export const saveDrawnBoundary = async ({
  server,
  mswServer,
  drawBoundaryPath,
  boundaryGeojson,
  cookie,
  query = '',
  formData = {}
}) => {
  mswServer.use(
    http.post(`${config.get('backend').apiUrl}/boundary/check`, () =>
      HttpResponse.json(boundaryGeojson)
    )
  )
  const checked = await submitForm({
    requestUrl: `${drawBoundaryPath}/check`,
    server,
    formData: { geometry: drawnPolygon },
    cookie
  })
  const { response, cookie: savedCookie } = await submitForm({
    requestUrl: `${drawBoundaryPath}/save${query}`,
    server,
    formData,
    cookie: checked.cookie
  })
  return { response, cookie: savedCookie }
}
