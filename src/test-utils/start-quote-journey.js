import { submitForm } from './submit-form.js'
import { routePath as startPath } from '../server/manage/start-page/routes.js'
import { routePath as whatWouldYouLikeToDoPath } from '../server/manage/what-would-you-like-to-do/route-path.js'

/**
 * Starts a quote journey through the real routes, by choosing it on the what
 * would you like to do page, so that the browser's session passes the quote
 * guard.
 * @param {{ server: import('@hapi/hapi').Server, cookie?: string | null }} params cookie: the browser's cookies to start from, when it already holds a session
 * @returns {Promise<string | null>} the browser's cookies afterwards
 */
export const startQuoteJourney = async ({ server, cookie = null }) => {
  const { cookie: startCookie } = await submitForm({
    requestUrl: startPath,
    server,
    formData: {},
    cookie
  })
  const started = await submitForm({
    requestUrl: whatWouldYouLikeToDoPath,
    server,
    formData: { whatWouldYouLikeToDo: 'quote' },
    cookie: startCookie
  })
  return started.cookie
}
