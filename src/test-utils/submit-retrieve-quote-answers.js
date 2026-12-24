import { submitForm } from './submit-form.js'
import { withSavedNrlReferenceSession } from './with-saved-nrl-reference-session.js'
import { fullQuote } from './fixtures/quote.js'

/**
 * Drive the real retrieve quote routes from the start, answering each page.
 * The backend response to the final email POST decides the outcome, so mock it
 * first. Returns the session cookie.
 * @param {import('@hapi/hapi').Server} server
 * @returns {Promise<string>}
 */
export async function submitRetrieveQuoteAnswers(server) {
  const { cookie } = await submitForm({
    requestUrl: '/request-to-use/enter-email',
    server,
    formData: { email: fullQuote.email.address },
    cookie: await withSavedNrlReferenceSession(server)
  })
  return cookie
}
