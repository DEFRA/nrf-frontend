import { http, HttpResponse } from 'msw'

/**
 * A request a stubbed endpoint received.
 * @typedef {object} CapturedRequest
 * @property {string} url
 * @property {Headers} headers
 * @property {Record<string, unknown>} [body] the JSON body, when it had one
 */

/**
 * The endpoint to stub, and how it answers.
 * @typedef {object} CaptureParams
 * @property {import('msw/node').SetupServerApi} mswServer
 * @property {'get' | 'post' | 'patch'} method
 * @property {string} url
 * @property {() => Response} [respond] an empty JSON object unless given
 */

/**
 * Stubs an endpoint on the file's MSW server, recording every request to it.
 * @param {CaptureParams} params
 * @returns {CapturedRequest[]} the requests received so far
 */
export const captureRequests = ({
  mswServer,
  method,
  url,
  respond = () => HttpResponse.json({})
}) => {
  const requests = []
  mswServer.use(
    http[method](url, async ({ request }) => {
      const text = await request.text()
      requests.push({
        url: request.url,
        headers: request.headers,
        ...(text && { body: JSON.parse(text) })
      })
      return respond()
    })
  )
  return requests
}

/** Answers as a service that cannot be reached. */
export const unreachable = () => HttpResponse.error()

/** How Wreck's error for such a service starts. */
export const unreachableMessage = 'Client request error'
