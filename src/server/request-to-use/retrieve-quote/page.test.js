import { http, HttpResponse } from 'msw'
import { config } from '../../../config/config.js'
import { setupTestServer } from '../../../test-utils/setup-test-server.js'
import { setupMswServer } from '../../../test-utils/setup-msw-server.js'
import { getResponse } from '../../../test-utils/get-response.js'
import {
  mockGetQuoteError,
  mockReadQuote,
  mockRedeemToken
} from '../../../test-utils/mock-get-quote.js'
import {
  committedSavedQuote,
  committedSavedQuoteWithoutCertificateObject,
  savedQuote
} from '../../../test-utils/fixtures/saved-quote.js'
import { magicLinkToken } from '../../../test-utils/fixtures/magic-link-token.js'
import { loadPage } from '../../../test-utils/load-page.js'
import { getYarCookie } from '../../../test-utils/yar-cookie.js'
import { getByRole } from '@testing-library/dom'

const reference = savedQuote.reference
const reviewQuoteDetailsPath = '/request-to-use/review-quote-details'
const linkExpiredPath = '/request-to-use/link-expired'
const alreadyCommittedPath = '/request-to-use/already-committed'
const startPagePath = '/manage/start-page'
const token = magicLinkToken
const magicLink = `/request-to-use/retrieve/${reference}/${token}`
const botUserAgent =
  'Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)'

const mswServer = setupMswServer()

describe('Retrieve quote magic link', () => {
  const getServer = setupTestServer()

  const openLink = ({ requestUrl = magicLink, headers } = {}) =>
    getServer().inject({ method: 'GET', url: requestUrl, headers })

  it('should redirect to the review and amend page for a valid link', async () => {
    const redeemRequests = mockRedeemToken(mswServer)
    mockReadQuote(mswServer, savedQuote)

    const response = await openLink()

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe(reviewQuoteDetailsPath)
    expect(redeemRequests).toEqual([{ token }])
  })

  it('should not put the token in the redirect URL', async () => {
    mockRedeemToken(mswServer)
    mockReadQuote(mswServer, savedQuote)

    const response = await openLink()

    expect(response.headers.location).not.toContain(token)
  })

  it('should treat a quote as committed when the backend sends no certificate object', async () => {
    mockRedeemToken(mswServer, { accessStatus: 'valid' })
    mockReadQuote(mswServer, committedSavedQuoteWithoutCertificateObject)

    const response = await openLink()

    expect(response.headers.location).toBe(alreadyCommittedPath)
  })

  describe.each([
    { linkState: 'live', accessStatus: 'valid' },
    { linkState: 'used or timed out', accessStatus: 'expired' }
  ])('when the quote is committed and the link is $linkState', (link) => {
    let linkResponse

    beforeEach(async () => {
      mockRedeemToken(mswServer, { accessStatus: link.accessStatus })
      mockReadQuote(mswServer, committedSavedQuote)
      linkResponse = await openLink()
    })

    it('should redirect to the already committed page', () => {
      expect(linkResponse.statusCode).toBe(302)
      expect(linkResponse.headers.location).toBe(alreadyCommittedPath)
    })

    it('should show the NRL reference on the already committed page', async () => {
      const document = await loadPage({
        requestUrl: alreadyCommittedPath,
        server: getServer(),
        cookie: getYarCookie(linkResponse)
      })

      // The already committed page's own tests check the full heading.
      expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
        committedSavedQuote.reference
      )
    })

    it('should send the user to the start page from the review and amend page', async () => {
      const response = await getResponse({
        server: getServer(),
        requestUrl: reviewQuoteDetailsPath,
        cookie: getYarCookie(linkResponse)
      })

      expect(response.statusCode).toBe(302)
      expect(response.headers.location).toBe(startPagePath)
    })
  })

  it('should redirect to the link expired page, without the token in the URL, when the link has been used or timed out', async () => {
    mockRedeemToken(mswServer, { accessStatus: 'expired' })
    mockReadQuote(mswServer, savedQuote)

    const response = await openLink()

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe(linkExpiredPath)
    expect(response.headers.location).not.toContain(token)
  })

  it.each([404, 500])(
    'should still redirect to the link expired page when the link has been used or timed out and reading the quote fails with a %i',
    async (status) => {
      mockRedeemToken(mswServer, { accessStatus: 'expired' })
      mockGetQuoteError(mswServer, reference, status)

      const response = await openLink()

      expect(response.statusCode).toBe(302)
      expect(response.headers.location).toBe(linkExpiredPath)

      // The page is not found unless the expired link was saved to the session.
      const linkExpiredResponse = await getResponse({
        server: getServer(),
        requestUrl: linkExpiredPath,
        cookie: getYarCookie(response)
      })
      expect(linkExpiredResponse.statusCode).toBe(200)
    }
  )

  it('should show the error page when the link is valid and reading the quote fails', async () => {
    mockRedeemToken(mswServer)
    mockGetQuoteError(mswServer, reference, 500)

    const response = await openLink()

    expect(response.statusCode).toBe(500)
  })

  it.each(['invalid', 'not_found'])(
    'should show the page not found page when the link is %s',
    async (accessStatus) => {
      mockRedeemToken(mswServer, { accessStatus })

      const response = await openLink()

      expect(response.statusCode).toBe(404)
    }
  )

  it('should not read the quote when the link is not valid', async () => {
    mockRedeemToken(mswServer, { accessStatus: 'invalid' })
    let quoteRead = false
    mswServer.use(
      http.get(`${config.get('backend').apiUrl}/quotes/${reference}`, () => {
        quoteRead = true
        return HttpResponse.json(savedQuote)
      })
    )

    await openLink()

    expect(quoteRead).toBe(false)
  })

  it('should not spend the link for a link previewer', async () => {
    const redeemRequests = mockRedeemToken(mswServer)

    const response = await openLink({
      headers: { 'user-agent': botUserAgent }
    })

    expect(response.statusCode).toBe(200)
    expect(response.headers.location).toBeUndefined()
    expect(redeemRequests).toEqual([])
  })

  it.each([
    ['the reference', `/request-to-use/retrieve/NRL-12/${token}`],
    ['the token', `/request-to-use/retrieve/${reference}/bad%20token`]
  ])(
    'should show the page not found page without calling the backend when %s is malformed',
    async (_name, requestUrl) => {
      const redeemRequests = mockRedeemToken(mswServer)

      const response = await openLink({ requestUrl })

      expect(response.statusCode).toBe(404)
      expect(redeemRequests).toEqual([])
    }
  )

  it('should show the error page when the backend fails', async () => {
    mswServer.use(
      http.post(
        `${config.get('backend').apiUrl}/quotes/${reference}/redeem-token`,
        () => HttpResponse.json({ ok: false }, { status: 500 })
      )
    )

    const response = await getResponse({
      server: getServer(),
      requestUrl: magicLink
    })

    expect(response.statusCode).toBe(500)
  })
})
