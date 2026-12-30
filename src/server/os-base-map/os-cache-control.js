import { config } from '../../config/config.js'
import { privateCacheControl } from '../common/helpers/private-cache-control.js'

const msPerSecond = 1000
const secondsDirectivePattern = /^[a-z-]+=(\d+)$/
const wholeSecondsPattern = /^\d+$/

/**
 * Directive names are case-insensitive. The first of any duplicates wins.
 *
 * @param {string} cacheControl
 * @returns {Map<string, string>} each whole directive, keyed by its name
 */
function parseDirectives(cacheControl) {
  const directives = new Map()
  for (const part of cacheControl.toLowerCase().split(',')) {
    const directive = part.trim()
    const name = directive.split('=')[0].trim()
    if (!directives.has(name)) {
      directives.set(name, directive)
    }
  }
  return directives
}

/**
 * Date.parse reads a bare number as a year, so only the exact HTTP format
 * counts.
 *
 * @param {string | null} value
 * @returns {number} NaN when the value is not an HTTP date
 */
function parseHttpDate(value) {
  const ms = Date.parse(value)
  return new Date(ms).toUTCString() === value ? ms : Number.NaN
}

/**
 * @param {object} params
 * @param {Map<string, string>} params.directives
 * @param {string} params.name
 * @returns {number | null} null when the directive is absent, and 0 when its
 * value is invalid, so that it never allows caching
 */
function directiveSeconds({ directives, name }) {
  if (!directives.has(name)) {
    return null
  }
  const seconds = secondsDirectivePattern.exec(directives.get(name))?.[1] ?? 0
  return Number(seconds)
}

/**
 * How old the response is: the larger of its Age and the time since its Date,
 * because an upstream cache may leave out Age or understate it.
 *
 * @param {Headers} headers
 * @returns {number}
 */
function ageSeconds(headers) {
  const age = headers.get('age') ?? ''
  const statedAge = wholeSecondsPattern.test(age) ? Number(age) : 0
  const sinceSent =
    (Date.now() - parseHttpDate(headers.get('date'))) / msPerSecond
  return Number.isNaN(sinceSent) ? statedAge : Math.max(statedAge, sinceSent)
}

/**
 * @param {Headers} headers
 * @returns {number} 0 when either date is invalid, as an unreadable expiry
 * counts as already expired
 */
function expiresLifetimeSeconds(headers) {
  const sentAt = headers.has('date')
    ? parseHttpDate(headers.get('date'))
    : Date.now()
  const seconds = (parseHttpDate(headers.get('expires')) - sentAt) / msPerSecond
  return Number.isNaN(seconds) ? 0 : seconds
}

/**
 * The whole seconds of freshness left on an upstream response. Our default
 * only applies when upstream sends no lifetime at all.
 *
 * @param {object} params
 * @param {Headers} params.headers
 * @param {Map<string, string>} params.directives
 * @returns {number}
 */
function remainingSeconds({ headers, directives }) {
  const maxAge = directiveSeconds({ directives, name: 'max-age' })
  if (maxAge === null && !headers.has('expires')) {
    return config.get('map.osTileCacheControlMaxAge')
  }

  const lifetime = maxAge ?? expiresLifetimeSeconds(headers)
  return Math.floor(lifetime - ageSeconds(headers))
}

/**
 * A shorter upstream stale window is kept.
 *
 * @param {Map<string, string>} directives
 * @returns {number}
 */
function staleWindowSeconds(directives) {
  const ourLimit = config.get('map.osStaleWhileRevalidateSeconds')
  const upstreamLimit =
    directiveSeconds({ directives, name: 'stale-while-revalidate' }) ?? ourLimit
  return Math.min(upstreamLimit, ourLimit)
}

/**
 * Ordnance Survey data is licensed, so it stays private to the browser, and
 * upstream limits on reusing it are kept. The proxy forwards no validators, so
 * a browser could only refetch a no-cache or expired response in full, which
 * makes storing it pointless.
 *
 * @param {Headers} headers the Ordnance Survey response headers
 * @returns {string}
 */
export function osCacheControl(headers) {
  const directives = parseDirectives(headers.get('cache-control') ?? '')
  const maxAge = remainingSeconds({ headers, directives })

  if (directives.has('no-store') || directives.has('no-cache') || maxAge <= 0) {
    return 'no-store'
  }

  if (directives.has('must-revalidate')) {
    return `private, max-age=${maxAge}, must-revalidate`
  }

  return privateCacheControl({
    maxAge,
    staleSeconds: staleWindowSeconds(directives)
  })
}
