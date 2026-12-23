import { submitForm } from './submit-form.js'
import { withValidRetrieveQuoteSession } from './with-valid-retrieve-quote-session.js'
import { fullQuote } from './fixtures/quote.js'

/**
 * Prime a retrieve quote session with an NRL reference saved and no email
 * entered yet, by driving the real routes. Returns the session cookie.
 * @param {import('@hapi/hapi').Server} server
 * @returns {Promise<string>}
 */
export async function withSavedNrlReferenceSession(server) {
  const { cookie: haveReferenceCookie } = await submitForm({
    requestUrl: '/request-to-use/have-nrl-reference',
    server,
    formData: { hasNrlReference: 'yes' },
    cookie: await withValidRetrieveQuoteSession(server)
  })

  const { cookie } = await submitForm({
    requestUrl: '/request-to-use/enter-nrl-reference',
    server,
    formData: { nrlReference: fullQuote.reference },
    cookie: haveReferenceCookie
  })

  return cookie
}
