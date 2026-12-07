import { http, HttpResponse } from 'msw'
import { config } from '../config/config.js'

/**
 * Stubs the backend upload endpoints (initiate, status and boundary check) for
 * one upload, with the boundary check answering through the given resolver.
 * @param {object} params
 * @param {import('msw/node').SetupServerApi} params.mswServer
 * @param {string} params.uploadId
 * @param {() => Response} params.checkResponse - builds the boundary check's response
 */
const stubUploadEndpoints = ({ mswServer, uploadId, checkResponse }) => {
  const backendUrl = config.get('backend').apiUrl
  mswServer.use(
    http.post(`${backendUrl}/upload/initiate`, () =>
      HttpResponse.json({
        uploadId,
        uploadUrl: `/upload-and-scan/${uploadId}`
      })
    ),
    http.get(`${backendUrl}/upload/${uploadId}/status`, () =>
      HttpResponse.json({ uploadStatus: 'ready' })
    ),
    http.post(`${backendUrl}/boundary/check/${uploadId}`, checkResponse)
  )
}

/**
 * Stub the backend upload endpoints so the boundary check fails with the
 * given error code, exercising the full upload → check → rejection flow.
 * @param {object} params
 * @param {import('msw/node').SetupServerApi} params.mswServer
 * @param {string} params.uploadId
 * @param {string} params.errorCode
 * @param {number} params.status
 */
export function stubUploadFlow({ mswServer, uploadId, errorCode, status }) {
  stubUploadEndpoints({
    mswServer,
    uploadId,
    checkResponse: () => HttpResponse.json({ error: errorCode }, { status })
  })
}

/**
 * Stub the backend upload endpoints so the boundary check succeeds with the
 * given boundary, exercising the full upload → check → preview flow.
 * @param {object} params
 * @param {import('msw/node').SetupServerApi} params.mswServer
 * @param {string} params.uploadId
 * @param {import('../server/common/types/boundary.js').BoundaryCheck} params.geojson - the checked boundary the check returns
 */
export function stubSuccessfulUploadFlow({ mswServer, uploadId, geojson }) {
  stubUploadEndpoints({
    mswServer,
    uploadId,
    checkResponse: () => HttpResponse.json(geojson)
  })
}
