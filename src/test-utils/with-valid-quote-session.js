import { submitForm } from './submit-form.js'
import { routePath as startPath } from '../server/manage/start-page/routes.js'
import { routePath as whatWouldYouLikeToDoPath } from '../server/manage/what-would-you-like-to-do/route-path.js'

/**
 * Starts a quote journey through the real routes, so that the browser's
 * session passes the quote guard.
 * @param {import('@hapi/hapi').Server} server
 * @param {string | null} [requestUrl] - a page to submit with no fields afterwards, for a test of that page
 * @param {string | null} [cookie] - the browser's cookies to start from, when it already holds a session
 * @returns {Promise<string | null>} the browser's cookies afterwards
 */
export const withValidQuoteSession = async (
  server,
  requestUrl = null,
  cookie = null
) => {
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
  if (!requestUrl) return started.cookie
  const { cookie: updatedCookie } = await submitForm({
    requestUrl,
    server,
    formData: {},
    cookie: started.cookie
  })
  return updatedCookie
}
