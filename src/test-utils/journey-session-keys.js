import { staleJourneySession } from './fixtures/session.js'

// Every top-level session key a journey stores, with the expired magic link
// and the validation flash
const journeySessionKeys = [
  ...Object.keys(staleJourneySession),
  'expiredLink',
  'quoteFlash'
]

/**
 * Registers an onPostHandler on the test server that writes the session keys
 * returned by getSession after every request reaching a handler; a null
 * return writes nothing.
 * @param {object} params
 * @param {import('@hapi/hapi').Server} params.server
 * @param {() => Record<string, unknown> | null} params.getSession - the keys to write, by name
 */
export function seedSessionKeysWith({ server, getSession }) {
  server.ext('onPostHandler', function seedSessionKeys(request, h) {
    for (const [key, value] of Object.entries(getSession() ?? {})) {
      request.yar.set(key, value)
    }
    return h.continue
  })
}

/**
 * Registers an onPostHandler on the test server that records every journey
 * session key after each request reaching a handler, so a test can show a
 * session was cleared.
 * @param {import('@hapi/hapi').Server} server
 * @returns {() => Record<string, unknown>} reader for the keys that held a value after the last such request
 */
export function observeJourneySessionKeys(server) {
  let keys = {}
  server.ext('onPostHandler', function recordSessionKeys(request, h) {
    keys = Object.fromEntries(
      journeySessionKeys
        .map((key) => [key, request.yar.get(key)])
        .filter(([, value]) => value !== null && value !== undefined)
    )
    return h.continue
  })
  return () => keys
}
