import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, beforeEach } from 'vitest'
import { config } from '../config/config.js'
import {
  clearTileCache,
  resetTileCacheClient
} from '../server/common/services/tile-cache.js'

const keyPrefixSetting = 'redis.keyPrefix'

/**
 * Gives a test file its own empty tile cache before each test. Test files run
 * in parallel against one Redis, so clearing a shared cache would remove tiles
 * another file is still using.
 */
export function setupTileCache() {
  const originalPrefix = config.get(keyPrefixSetting)

  beforeAll(() => {
    config.set(keyPrefixSetting, `tile-cache-test-${randomUUID()}:`)
    resetTileCacheClient()
  })

  beforeEach(async () => {
    await clearTileCache()
  })

  afterAll(async () => {
    await clearTileCache()
    config.set(keyPrefixSetting, originalPrefix)
    resetTileCacheClient()
  })
}
