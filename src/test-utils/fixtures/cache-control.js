// Written out rather than built from config, so a changed default fails a test.
export const noStoreHeader = 'no-store, no-cache, must-revalidate, max-age=0'
export const oneDayCaching =
  'private, max-age=86400, stale-while-revalidate=604800'
export const oneHourCaching =
  'private, max-age=3600, stale-while-revalidate=604800'
export const edpTileCaching = 'public, max-age=300, must-revalidate'
export const aerialCaching =
  'private, max-age=2592000, stale-while-revalidate=2592000'
export const upstreamOneHour = 'max-age=3600'
export const upstreamPublicOneHour = 'public, max-age=3600'
