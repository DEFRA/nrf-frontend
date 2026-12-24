import { submitForm } from './submit-form.js'

/**
 * Starts a quote journey through the real routes, by choosing it on the what
 * would you like to do page, so that the browser's session passes the quote
 * guard.
 * @param {{ server: import('@hapi/hapi').Server, cookie?: string | null }} params cookie: the browser's cookies to start from, when it already holds a session
 * @returns {Promise<string | null>} the browser's cookies afterwards
 */
export const startQuoteJourney = async ({ server, cookie = null }) => {
  const { cookie: startCookie } = await submitForm({
    requestUrl: '/manage/start-page',
    server,
    formData: {},
    cookie
  })
  const started = await submitForm({
    requestUrl: '/manage/what-would-you-like-to-do',
    server,
    formData: { whatWouldYouLikeToDo: 'quote' },
    cookie: startCookie
  })
  return started.cookie
}
