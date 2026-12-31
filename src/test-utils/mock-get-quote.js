import { http, HttpResponse } from 'msw'
import { config } from '../config/config.js'
import { fullQuote, originalHousingUnits } from './fixtures/quote.js'

export const mockReadQuote = (mswServer, quoteData = fullQuote) => {
  mswServer.use(
    http.get(
      `${config.get('backend').apiUrl}/quotes/${quoteData.reference}`,
      () => HttpResponse.json(quoteData)
    )
  )
}

export const mockGetQuoteError = (mswServer, reference, status) => {
  mswServer.use(
    http.get(`${config.get('backend').apiUrl}/quotes/${reference}`, () =>
      HttpResponse.json({ ok: false }, { status })
    )
  )
}

export const mockEmailQuoteLink = (mswServer, matchingQuote = fullQuote) => {
  mswServer.use(
    http.post(
      `${config.get('backend').apiUrl}/quotes/email-quote-link`,
      async ({ request }) => {
        const { reference, email } = await request.json()
        const matched =
          reference === matchingQuote.reference &&
          email.toLowerCase() === matchingQuote.email.address.toLowerCase()
        const committed =
          matched && Boolean(matchingQuote.commitmentCertificateCreatedAt)
        return HttpResponse.json({ matched, committed })
      }
    )
  )
}

export const mockEmailQuoteLinkError = (mswServer, status) => {
  mswServer.use(
    http.post(`${config.get('backend').apiUrl}/quotes/email-quote-link`, () =>
      HttpResponse.json({ ok: false }, { status })
    )
  )
}

export const mockRedeemToken = (
  mswServer,
  { reference = fullQuote.reference, accessStatus = 'valid' } = {}
) => {
  const requests = []
  mswServer.use(
    http.post(
      `${config.get('backend').apiUrl}/quotes/${reference}/redeem-token`,
      async ({ request }) => {
        requests.push(await request.json())
        return HttpResponse.json({ accessStatus })
      }
    )
  )
  return requests
}

export const mockDeleteQuote = (
  mswServer,
  { reference = fullQuote.reference, status = 204 } = {}
) => {
  const requests = []
  mswServer.use(
    http.delete(`${config.get('backend').apiUrl}/quotes/${reference}`, () => {
      requests.push(reference)
      // A 204 must have no body, so this is a plain response, not json()
      return new HttpResponse(null, { status })
    })
  )
  return requests
}

export const mockResendLink = (
  mswServer,
  {
    reference = fullQuote.reference,
    matched = true,
    email = fullQuote.email.address
  } = {}
) => {
  const requests = []
  mswServer.use(
    http.post(
      `${config.get('backend').apiUrl}/quotes/${reference}/resend-link`,
      async ({ request }) => {
        requests.push(await request.json())
        return HttpResponse.json(matched ? { matched, email } : { matched })
      }
    )
  )
  return requests
}

/**
 * How the backend answers a commitment certificate request.
 * @typedef {object} CommitmentCertificateStub
 * @property {string} [reference]
 * @property {number} [status]
 * @property {{ outcome?: string }} [body]
 */

/**
 * @param {import('msw/node').SetupServerApi} mswServer
 * @param {CommitmentCertificateStub} [options]
 * @returns {Record<string, unknown>[]} the JSON bodies of the requests received
 */
export const mockCommitmentCertificate = (
  mswServer,
  { reference = fullQuote.reference, status = 200, body = {} } = {}
) => {
  const requests = []
  mswServer.use(
    http.patch(
      `${config.get('backend').apiUrl}/quotes/${reference}/commitment-certificate`,
      async ({ request }) => {
        requests.push(await request.json())
        return HttpResponse.json(body, { status })
      }
    )
  )
  return requests
}

/**
 * How the backend answers a comparison with the original quote.
 * @typedef {object} ComparisonStub
 * @property {boolean} [boundariesMatch]
 * @property {boolean} [originalCoversUnits]
 * @property {number} [status]
 */

/**
 * Stubs the backend's comparison of the current quote with the original quote.
 * The answer is the body the backend sends to a request carrying the current
 * housing units.
 * @param {import('msw/node').SetupServerApi} mswServer
 * @param {ComparisonStub} [options]
 * @returns {Record<string, unknown>[]} the JSON bodies of the requests received
 */
export const mockCompareBoundaries = (
  mswServer,
  { boundariesMatch = true, originalCoversUnits = false, status = 200 } = {}
) => {
  const requests = []
  mswServer.use(
    http.post(
      `${config.get('backend').apiUrl}/quotes/compare-boundaries`,
      async ({ request }) => {
        requests.push(await request.json())
        return HttpResponse.json(
          { boundariesMatch, originalHousingUnits, originalCoversUnits },
          { status }
        )
      }
    )
  )
  return requests
}
