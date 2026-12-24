import { getByRole, getByText, within } from '@testing-library/dom'
import { setupTestServer } from '../../../test-utils/setup-test-server.js'
import { loadPage } from '../../../test-utils/load-page.js'
import { withValidQuoteSession } from '../../../test-utils/with-valid-quote-session.js'
import { initiateUpload } from '../../common/services/uploader.js'
import { config } from '../../../config/config.js'

import { getQuoteDataFromCache } from '../helpers/quote-session-cache/index.js'
import { testGtmContainerId } from '../../../test-utils/fixtures/test-gtm-container-id.js'

vi.mock('../helpers/quote-session-cache/index.js')
vi.mock('../../common/services/uploader.js')

const MAX = config.get('sessionRateLimit.maxRequestsPerSession')

describe('Upload boundary page', () => {
  const getServer = setupTestServer()
  let cookie

  beforeEach(async () => {
    cookie = await withValidQuoteSession(getServer())
    vi.mocked(getQuoteDataFromCache).mockReturnValue({
      planningType: 'full-planning-permission',
      boundaryEntryType: 'upload'
    })
    vi.mocked(initiateUpload).mockResolvedValue({
      uploadId: 'test-upload-id',
      uploadUrl: '/upload-and-scan/test-upload-id'
    })
  })

  it('should render a page heading, title and back link', async () => {
    const document = await loadPage({
      requestUrl: '/quote/upload-boundary',
      server: getServer(),
      cookie
    })
    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      'Upload a red line boundary file'
    )
    expect(document.title).toBe(
      'Upload boundary - Nature restoration levy - GOV.UK'
    )
    expect(getByRole(document, 'link', { name: 'Back' })).toHaveAttribute(
      'href',
      '/quote/boundary-type'
    )
  })

  it('should render a form with action pointing to upload endpoint', async () => {
    const document = await loadPage({
      requestUrl: '/quote/upload-boundary',
      server: getServer(),
      cookie
    })
    const form = document.querySelector('main form')
    expect(form).toHaveAttribute('action', '/upload-and-scan/test-upload-id')
    expect(form).toHaveAttribute('method', 'post')
    expect(form).toHaveAttribute('enctype', 'multipart/form-data')
  })

  it('should render the different-format guidance in a collapsed details component', async () => {
    const document = await loadPage({
      requestUrl: '/quote/upload-boundary',
      server: getServer(),
      cookie
    })
    const form = document.querySelector('main form')
    const details = getByRole(form, 'group')
    expect(
      getByText(details, 'My file is in a different format')
    ).toBeInTheDocument()
    expect(
      getByText(
        details,
        "You'll need to re-export the shape from the tool used to create it originally. If you don't have access to the file types listed, you can draw on a map instead."
      )
    ).toBeInTheDocument()
  })

  it('should call initiateUpload with correct parameters', async () => {
    await loadPage({
      requestUrl: '/quote/upload-boundary',
      server: getServer(),
      cookie
    })
    expect(initiateUpload).toHaveBeenCalledWith({
      redirect: '/quote/checking-file'
    })
  })

  it('should show an error when upload initiation fails', async () => {
    vi.mocked(initiateUpload).mockResolvedValue({
      error: 'Unable to initiate upload'
    })

    const document = await loadPage({
      requestUrl: '/quote/upload-boundary',
      server: getServer(),
      cookie
    })

    expect(document.title).toBe(
      'Error: Upload boundary - Nature restoration levy - GOV.UK'
    )
    expect(
      getByRole(document, 'heading', { name: 'There is a problem' })
    ).toBeInTheDocument()
    expect(getByText(document, 'Unable to initiate upload')).toBeInTheDocument()
  })

  it('should show fallback message when no upload URL is available', async () => {
    vi.mocked(initiateUpload).mockResolvedValue({})

    const document = await loadPage({
      requestUrl: '/quote/upload-boundary',
      server: getServer(),
      cookie
    })

    expect(
      getByText(
        document,
        'Unable to start file upload. Please try again later.'
      )
    ).toBeInTheDocument()
    expect(document.querySelector('main form')).not.toBeInTheDocument()
  })

  describe('GTM upload_result event', () => {
    beforeEach(() => {
      config.set('gtmId', testGtmContainerId)
    })

    afterEach(() => {
      config.set('gtmId', null)
    })

    it('does not push on a normal page load with no upload rejection', async () => {
      const document = await loadPage({
        requestUrl: '/quote/upload-boundary',
        server: getServer(),
        cookie
      })

      const { queryByTestId } = within(document.documentElement)
      expect(queryByTestId('gtm-upload-result')).toBeNull()
    })
  })

  it('returns 429 once the session has hit the request limit', async () => {
    for (let i = 0; i < MAX; i++) {
      await getServer().inject({
        method: 'GET',
        url: '/quote/upload-boundary',
        headers: { cookie }
      })
    }

    const response = await getServer().inject({
      method: 'GET',
      url: '/quote/upload-boundary',
      headers: { cookie }
    })
    expect(response.statusCode).toBe(429)
  })
})
