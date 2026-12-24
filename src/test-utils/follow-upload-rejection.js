import { loadPage } from './load-page.js'

/**
 * Visit the upload-received page (which triggers the boundary check and the
 * redirect-with-flash on rejection), then load the upload page the user is
 * redirected back to, returning its document.
 * @param {object} params
 * @param {import('@hapi/hapi').Server} params.server
 * @param {string} params.cookie
 */
export async function followUploadRejection({ server, cookie }) {
  await server.inject({
    method: 'GET',
    url: '/quote/checking-file',
    headers: { cookie }
  })
  return loadPage({ requestUrl: '/quote/upload-boundary', server, cookie })
}
