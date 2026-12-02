import { submitForm } from './submit-form.js'
import { withSavedNrlReferenceSession } from './with-saved-nrl-reference-session.js'
import { fullQuote } from './fixtures/quote.js'
import { routePath as enterEmailPath } from '../server/request-to-use/enter-email/route-path.js'

/**
 * Drive the real retrieve quote routes from the start, answering each page.
 * The backend response to the final email POST decides the outcome, so mock it
 * first. Returns the session cookie.
 * @param {import('@hapi/hapi').Server} server
 * @returns {Promise<string>}
 */
export async function submitRetrieveQuoteAnswers(server) {
  const { cookie } = await submitForm({
    requestUrl: enterEmailPath,
    server,
    formData: { email: fullQuote.email.address },
    cookie: await withSavedNrlReferenceSession(server)
  })
  return cookie
}
