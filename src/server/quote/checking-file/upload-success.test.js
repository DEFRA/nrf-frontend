import { routePath } from './routes.js'
import { routePath as filePreviewPath } from '../file-preview/routes.js'
import { statusCodes } from '../../common/constants/status-codes.js'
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
      url: routePath,
      headers: { cookie }
    })

    expect(response.statusCode).toBe(statusCodes.redirectAfterPost)
    expect(response.headers.location).toBe(filePreviewPath)
  })

  it('carries change=true on the redirect in change mode', async () => {
    stubSuccessfulUploadFlow({ mswServer, uploadId, geojson: boundaryGeojson })
    const cookie = await primeUploadSession({ server: getServer() })

    const response = await getServer().inject({
      method: 'GET',
      url: `${routePath}?change=true`,
      headers: { cookie }
    })

    expect(response.statusCode).toBe(statusCodes.redirectAfterPost)
    expect(response.headers.location).toBe(`${filePreviewPath}?change=true`)
  })
})
