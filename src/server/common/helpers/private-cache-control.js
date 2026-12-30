/**
 * Caching for licensed map data: only the user's own browser may keep it, never
 * a shared cache.
 *
 * @param {object} params
 * @param {number} params.maxAge seconds
 * @param {number} params.staleSeconds how long an expired copy may be shown
 * while the browser fetches a new one
 * @returns {string}
 */
export function privateCacheControl({ maxAge, staleSeconds }) {
  return `private, max-age=${maxAge}, stale-while-revalidate=${staleSeconds}`
}
