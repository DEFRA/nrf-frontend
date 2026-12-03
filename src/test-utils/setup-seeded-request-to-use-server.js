import { createServer } from '../server/server.js'
import { ensureRedis } from './ensure-redis.js'
import { requestToUseSession } from '../server/request-to-use/helpers/request-to-use-session/index.js'
import { fullQuote } from './fixtures/quote.js'
import { recalculatedLevy } from './fixtures/levy.js'

/**
 * onPostHandler extension that seeds the request to use session after every response.
 * @param {import('@hapi/hapi').Request} request
 * @param {import('@hapi/hapi').ResponseToolkit} h
 * @returns {symbol} continue
 */
export function seedRequestToUseSession(request, h) {
  requestToUseSession.save(request, {
    nrlReference: fullQuote.reference,
    levy: recalculatedLevy
  })
  return h.continue
}

/**
 * Registers an onPostHandler on the test server that saves the request to use session
 * returned by getSession after every response; a null return saves nothing.
 * @param {import('@hapi/hapi').Server} server
 * @param {() => import('../server/common/types/session.js').RequestToUseSessionData | null} getSession
 */
export function seedRequestToUseSessionWith(server, getSession) {
  server.ext('onPostHandler', function seedSession(request, h) {
    const session = getSession()
    if (session) {
      requestToUseSession.save(request, session)
    }
    return h.continue
  })
}

let seededServer = null
let initPromise = null

async function getSeededServer() {
  if (seededServer) return seededServer
  if (initPromise) return initPromise

  initPromise = (async () => {
    await ensureRedis()
    const server = await createServer()
    // Seeds requestToUse after every response, so tests using this server can
    // never exercise the missing-requestToUse path: that runs against
    // setupTestServer instead (see the redirect tests in review-quote-details).
    server.ext('onPostHandler', seedRequestToUseSession)
    await server.initialize()
    seededServer = server
    return seededServer
  })()

  return initPromise
}

export const setupSeededRequestToUseServer = () => {
  let server

  beforeAll(async () => {
    server = await getSeededServer()
  })

  return () => server
}
