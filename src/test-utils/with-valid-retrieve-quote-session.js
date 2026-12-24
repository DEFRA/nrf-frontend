import { submitForm } from './submit-form.js'

/**
 * Prime a retrieve quote session by driving the real routes: start page, then
 * choosing to request to use. Returns the session cookie.
 * @param {import('@hapi/hapi').Server} server
 * @returns {Promise<string>}
 */
export async function withValidRetrieveQuoteSession(server) {
  const { cookie } = await submitForm({
    requestUrl: '/manage/start-page',
    server,
    formData: {}
  })
  const { cookie: updatedCookie } = await submitForm({
    requestUrl: '/manage/what-would-you-like-to-do',
    server,
    formData: { whatWouldYouLikeToDo: 'request-to-use' },
    cookie
  })
  return updatedCookie
}
