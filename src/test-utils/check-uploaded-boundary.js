import { stubSuccessfulUploadFlow } from './stub-upload-flow.js'
import { submitForm } from './submit-form.js'
import { uploadId } from './fixtures/upload-id.js'

/**
 * Runs the boundary check of an upload whose check returns the given
 * boundary, leaving it in the session for the file preview page.
 * @param {object} params
 * @param {import('@hapi/hapi').Server} params.server
 * @param {import('msw/node').SetupServerApi} params.mswServer
 * @param {import('../server/common/types/boundary.js').BoundaryCheck} params.geojson - the checked boundary the check returns
 * @param {string} params.cookie - the session cookie
 * @returns {Promise<void>}
 */
export async function checkUploadedBoundary({
  server,
  mswServer,
  geojson,
  cookie
}) {
  stubSuccessfulUploadFlow({ mswServer, uploadId, geojson })
  await submitForm({
    requestUrl: `/quote/check-boundary/${uploadId}`,
    server,
    formData: {},
    cookie
  })
}
