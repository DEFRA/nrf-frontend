import { setupTestServer } from '../../test-utils/setup-test-server.js'
import { setupMswServer } from '../../test-utils/setup-msw-server.js'
import { getResponse } from '../../test-utils/get-response.js'
import { submitForm } from '../../test-utils/submit-form.js'
import {
  mockReadQuote,
  mockResendLink
} from '../../test-utils/mock-get-quote.js'
import { withEmailAcceptedSession } from '../../test-utils/with-email-accepted-session.js'
import { submitRequestNewLink } from '../../test-utils/with-expired-link-session.js'
import { certificateQuote, fullQuote } from '../../test-utils/fixtures/quote.js'

const mswServer = setupMswServer()

const emailSentSessions = [
  {
    entryPoint: 'submitting the email address',
    createSession: async (server) => withEmailAcceptedSession(server, mswServer)
  },
  {
    entryPoint: 'requesting a new link from the link expired page',
    createSession: async (server) => {
      mockResendLink(mswServer)
      const { cookie } = await submitRequestNewLink({
        server,
        mswServer
      })
      return cookie
    }
  }
]

const unreachablePaths = [
  '/manage/what-would-you-like-to-do',
  '/request-to-use/have-nrl-reference',
  '/request-to-use/enter-nrl-reference',
  '/request-to-use/enter-email',
  '/request-to-use/no-nrl-reference',
  '/request-to-use/quote-not-matched',
  '/request-to-use/already-committed'
]

const reachablePaths = [
  '/manage/start-page',
  '/request-to-use/email-confirmation',
  `/request-to-use/enter-nrl-reference?nrlReference=${fullQuote.reference}`,
  '/request-to-use/delete-quote-confirmation'
]

// Pages with their own session checks, outside the retrieve quote journey's
// email sent state.
const pathsWithOwnSessionChecks = [
  '/request-to-use/retrieve/{reference}/{token}',
  '/request-to-use/review-quote-details',
  '/request-to-use/accept-levy',
  '/request-to-use/variation',
  '/request-to-use/original-committed',
  '/request-to-use/original-reference',
  '/request-to-use/delete-quote',
  '/request-to-use/defra-account-user-type',
  '/request-to-use/defra-account-individual',
  '/request-to-use/defra-account-organisation',
  '/request-to-use/defra-account-agent',
  '/request-to-use/check-email',
  '/request-to-use/change/planning-type',
  '/request-to-use/change/confirm-housing',
  '/request-to-use/change/unit-number',
  '/request-to-use/change/application-type-not-available',
  '/request-to-use/change/not-housing',
  '/request-to-use/change/boundary-type',
  '/request-to-use/change/draw-boundary',
  '/request-to-use/change/upload-boundary',
  '/request-to-use/change/checking-file',
  '/request-to-use/change/file-preview',
  '/request-to-use/change/not-in-edp',
  '/request-to-use/change/excluded-area',
  '/request-to-use/change/enter-address',
  '/request-to-use/change/accept-levy',
  '/request-to-use/change/variation',
  '/request-to-use/change/original-committed',
  '/request-to-use/change/original-reference',
  '/request-to-use/change/original-reference-not-matched',
  '/request-to-use/change/original-boundary-not-matched',
  '/request-to-use/change/delete-quote',
  '/request-to-use/change/delete-quote-details',
  '/request-to-use/link-expired',
  '/request-to-use/enter-address',
  '/request-to-use/review-details',
  '/request-to-use/read-this',
  '/request-to-use/check-your-answers',
  '/request-to-use/confirmation',
  '/request-to-use/original-reference-not-matched',
  '/request-to-use/original-boundary-not-matched',
  '/request-to-use/not-enough-capacity',
  '/request-to-use/use-original-commitment'
]

describe('After the retrieve quote email is sent', () => {
  const getServer = setupTestServer()

  describe.each(emailSentSessions)('when $entryPoint', ({ createSession }) => {
    it.each(unreachablePaths)(
      'should redirect %s to the start page',
      async (requestUrl) => {
        const cookie = await createSession(getServer())

        const response = await getResponse({
          server: getServer(),
          requestUrl,
          cookie
        })

        expect(response.statusCode).toBe(302)
        expect(response.headers.location).toBe('/manage/start-page')
      }
    )

    it('should send the commitment certificate to sign in, whatever the session', async () => {
      mockReadQuote(mswServer, certificateQuote)
      const cookie = await createSession(getServer())

      const response = await getResponse({
        server: getServer(),
        requestUrl: `/request-to-use/commitment-certificate/${certificateQuote.reference}`,
        cookie
      })

      expect(response.statusCode).toBe(302)
      expect(response.headers.location).toBe('/auth/sign-in')
    })

    it.each(reachablePaths)('should still show %s', async (requestUrl) => {
      const cookie = await createSession(getServer())

      const response = await getResponse({
        server: getServer(),
        requestUrl,
        cookie
      })

      expect(response.statusCode).toBe(200)
    })

    it('should redirect the review quote details page to the start page', async () => {
      const cookie = await createSession(getServer())

      const response = await getResponse({
        server: getServer(),
        requestUrl: '/request-to-use/review-quote-details',
        cookie
      })

      expect(response.statusCode).toBe(302)
      expect(response.headers.location).toBe('/manage/start-page')
    })

    it('should redirect the accept levy page to the start page', async () => {
      const cookie = await createSession(getServer())

      const response = await getResponse({
        server: getServer(),
        requestUrl: '/request-to-use/accept-levy',
        cookie
      })

      expect(response.statusCode).toBe(302)
      expect(response.headers.location).toBe('/manage/start-page')
    })

    it('should redirect the delete quote page to the start page', async () => {
      const cookie = await createSession(getServer())

      const response = await getResponse({
        server: getServer(),
        requestUrl: '/request-to-use/delete-quote',
        cookie
      })

      expect(response.statusCode).toBe(302)
      expect(response.headers.location).toBe('/manage/start-page')
    })

    it('should show the page not found page for the link expired page', async () => {
      const cookie = await createSession(getServer())

      const response = await getResponse({
        server: getServer(),
        requestUrl: '/request-to-use/link-expired',
        cookie
      })

      expect(response.statusCode).toBe(404)
    })

    describe('after starting again from the start page', () => {
      it('should redirect the email confirmation page to the start page', async () => {
        const { cookie } = await submitForm({
          requestUrl: '/manage/start-page',
          server: getServer(),
          formData: {},
          cookie: await createSession(getServer())
        })

        const response = await getResponse({
          server: getServer(),
          requestUrl: '/request-to-use/email-confirmation',
          cookie
        })

        expect(response.statusCode).toBe(302)
        expect(response.headers.location).toBe('/manage/start-page')
      })

      it('should redirect the email confirmation page to the start page once request to use is chosen again', async () => {
        const server = getServer()
        let { cookie } = await submitForm({
          requestUrl: '/manage/start-page',
          server,
          formData: {},
          cookie: await createSession(server)
        })
        ;({ cookie } = await submitForm({
          requestUrl: '/manage/what-would-you-like-to-do',
          server,
          formData: { whatWouldYouLikeToDo: 'request-to-use' },
          cookie
        }))

        const response = await getResponse({
          server,
          requestUrl: '/request-to-use/email-confirmation',
          cookie
        })

        expect(response.statusCode).toBe(302)
        expect(response.headers.location).toBe('/manage/start-page')
      })
    })
  })

  it('should have decided for every request to use page whether it stays reachable', () => {
    const knownPaths = new Set(
      [
        ...unreachablePaths,
        ...reachablePaths,
        ...pathsWithOwnSessionChecks,
        '/request-to-use/commitment-certificate/{reference}'
      ].map((path) => path.split('?')[0])
    )

    const requestToUsePaths = getServer()
      .table()
      .filter(
        ({ method, path }) =>
          method === 'get' && path.startsWith('/request-to-use')
      )
      .map(({ path }) => path)

    expect(requestToUsePaths.filter((path) => !knownPaths.has(path))).toEqual(
      []
    )
  })
})
