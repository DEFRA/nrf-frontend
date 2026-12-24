// @vitest-environment jsdom
import { checkBoundary } from '../../common/services/boundary.js'
import { setupTestServer } from '../../../test-utils/setup-test-server.js'
import { loadPage } from '../../../test-utils/load-page.js'
import { submitForm } from '../../../test-utils/submit-form.js'
import { runAxeChecks } from '../../../test-utils/axe-helper.js'

vi.mock('../../common/services/boundary.js')

const mockGeojson = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 0]
          ]
        ]
      },
      properties: {}
    }
  ]
}

describe('Boundary map page accessibility checks', () => {
  const getServer = setupTestServer()

  it('should have no HTML accessibility issues after an invalid form submission', async () => {
    vi.mocked(checkBoundary).mockResolvedValue({ geojson: mockGeojson })

    const { cookie } = await submitForm({
      requestUrl: '/quote/check-boundary/test-upload-id',
      server: getServer(),
      formData: {}
    })
    const { cookie: postCookie } = await submitForm({
      requestUrl: '/quote/file-preview',
      server: getServer(),
      formData: {},
      cookie
    })
    const document = await loadPage({
      requestUrl: '/quote/file-preview',
      server: getServer(),
      cookie: postCookie
    })
    await runAxeChecks(document.documentElement)
  })
})
