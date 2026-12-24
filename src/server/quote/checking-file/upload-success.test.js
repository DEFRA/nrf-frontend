import { setupTestServer } from '../../../test-utils/setup-test-server.js'
import { setupMswServer } from '../../../test-utils/setup-msw-server.js'
import { primeUploadSession } from '../../../test-utils/prime-upload-session.js'
import { boundaryGeojson } from '../../../test-utils/fixtures/boundary-geojson.js'
import { uploadId } from '../../../test-utils/fixtures/upload-id.js'
import { stubSuccessfulUploadFlow } from '../../../test-utils/stub-upload-flow.js'

const mswServer = setupMswServer()

describe('Upload checked successfully', () => {
  const getServer = setupTestServer()

  it('redirects to the file preview once the boundary check succeeds', async () => {
    stubSuccessfulUploadFlow({ mswServer, uploadId, geojson: boundaryGeojson })
    const cookie = await primeUploadSession({ server: getServer() })

    const response = await getServer().inject({
      method: 'GET',
      url: '/quote/checking-file',
      headers: { cookie }
    })

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe('/quote/file-preview')
  })

  it('carries change=true on the redirect in change mode', async () => {
    stubSuccessfulUploadFlow({ mswServer, uploadId, geojson: boundaryGeojson })
    const cookie = await primeUploadSession({ server: getServer() })

    const response = await getServer().inject({
      method: 'GET',
      url: '/quote/checking-file?change=true',
      headers: { cookie }
    })

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe('/quote/file-preview?change=true')
  })
})
