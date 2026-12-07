import { routePath } from './routes.js'
import { routePath as changeUploadBoundaryPath } from '../upload-boundary/route-path.js'
import { routePath as changeFilePreviewPath } from '../file-preview/route-path.js'
import { setupTestServer } from '../../../../test-utils/setup-test-server.js'
import { setupSeededRequestToUseServer } from '../../../../test-utils/setup-seeded-request-to-use-server.js'
import { setupMswServer } from '../../../../test-utils/setup-msw-server.js'
import { getResponse } from '../../../../test-utils/get-response.js'
import { primeUploadSession } from '../../../../test-utils/prime-upload-session.js'
import { withCompleteQuoteSession } from '../../../../test-utils/with-complete-quote-session.js'
import { boundaryGeojson } from '../../../../test-utils/fixtures/boundary-geojson.js'
import { uploadId } from '../../../../test-utils/fixtures/upload-id.js'
import { stubSuccessfulUploadFlow } from '../../../../test-utils/stub-upload-flow.js'

const mswServer = setupMswServer()

describe('Change checking file page', () => {
  const getServer = setupTestServer()
  const getSeededServer = setupSeededRequestToUseServer()

  it('should redirect to the start page when there is no request to use session', async () => {
    const response = await getResponse({
      server: getServer(),
      requestUrl: routePath,
      cookie: await withCompleteQuoteSession(getServer())
    })

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe('/manage/start-page')
  })

  it('should redirect to the change upload boundary page when there is no pending upload', async () => {
    const response = await getResponse({
      server: getSeededServer(),
      requestUrl: routePath,
      cookie: await withCompleteQuoteSession(getSeededServer())
    })

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe(changeUploadBoundaryPath)
  })

  it('should redirect to the change file preview once the boundary check succeeds', async () => {
    stubSuccessfulUploadFlow({ mswServer, uploadId, geojson: boundaryGeojson })
    const cookie = await primeUploadSession({
      server: getSeededServer(),
      uploadPagePath: changeUploadBoundaryPath,
      primeSession: withCompleteQuoteSession
    })

    const response = await getSeededServer().inject({
      method: 'GET',
      url: routePath,
      headers: { cookie }
    })

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(changeFilePreviewPath)
  })
})
