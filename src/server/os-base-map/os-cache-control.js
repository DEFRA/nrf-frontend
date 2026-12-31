import { privateCacheControl } from '../common/helpers/private-cache-control.js'

// Ordnance Survey sends no caching headers, so we set our own. Its data is
// licensed, so only the user's browser may keep it.
export const osCacheControl = privateCacheControl({
  maxAge: 86400, // 1 day
  staleSeconds: 604800 // 7 days
})
