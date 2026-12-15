import joi from 'joi'
import { createSessionNamespace } from '../../../common/helpers/session-namespace/index.js'

// Longer than any page's path in the service, and a length every browser accepts in a URL
const maxRedirectToLength = 2048

export const privateBetaSession = createSessionNamespace({
  key: 'privateBeta',
  schema: joi.object({
    redirectTo: joi.string().max(maxRedirectToLength).optional().allow(null)
  })
})

/**
 * The page to send the user on to, for use once: the key is cleared so that a
 * later submit cannot send them back to a page they asked for earlier.
 * @param {import('@hapi/hapi').Request} request
 * @returns {import('../../../common/types/session.js').PrivateBetaSessionData} the page that was remembered, if any
 */
export const takeRedirectTo = (request) => {
  const { redirectTo } = privateBetaSession.get(request) ?? {}
  privateBetaSession.clear(request)
  return { redirectTo }
}
