import { EventEmitter } from 'node:events'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  aerialTilePath,
  uncachedAerialTilePath
} from '../../../test-utils/fixtures/map-tiles.js'

function makeScanStream(batches, error) {
  const emitter = new EventEmitter()
  process.nextTick(() => {
    if (error) {
      emitter.emit('error', error)
      return
    }
    for (const batch of batches) {
      emitter.emit('data', batch)
    }
    emitter.emit('end')
  })
  return emitter
}

const mockClient = vi.hoisted(() => ({
  getBuffer: vi.fn(),
  set: vi.fn(),
  scanStream: vi.fn(),
  del: vi.fn()
}))

const buildRedisClient = vi.hoisted(() => vi.fn(() => mockClient))

vi.mock('../helpers/redis-client.js', () => ({ buildRedisClient }))

vi.mock('../../../config/config.js', () => ({
  config: {
    get: vi.fn((key) => {
      if (key === 'redis') {
        return { host: 'localhost' }
      }
      if (key === 'map.tileRedisCacheTtlSeconds') {
        return 86400
      }
      if (key === 'redis.keyPrefix') {
        return 'nrf-frontend:'
      }
      return null
    })
  }
}))

const mockLogger = vi.hoisted(() => ({ error: vi.fn(), info: vi.fn() }))
vi.mock('../helpers/logging/logger.js', () => ({
  createLogger: () => mockLogger
}))

const {
  clearTileCache,
  getCachedTile,
  isAerialTilePath,
  isCacheableTilePath,
  resetTileCacheClient,
  setCachedTile
} = await import('./tile-cache.js')

describe('tile-cache', () => {
  afterEach(() => {
    resetTileCacheClient()
  })

  describe('isCacheableTilePath', () => {
    it.each([
      'tiles/edp_boundaries/8/130/85.mvt',
      'tiles/edp_excluded_areas/8/130/85.mvt',
      'aerial_proxy/0/0/0',
      'aerial_proxy/7/63/42',
      'aerial_proxy/8/127/85',
      'aerial_proxy/9/255/170',
      aerialTilePath,
      'aerial_proxy/14/8183/5448'
    ])('accepts tile path %s', (path) => {
      expect(isCacheableTilePath(path)).toBe(true)
    })

    it.each([
      '',
      'boundary-validation',
      'tiles/edp_boundaries/8/130/85.json',
      'tiles/edp_boundaries/8/130.mvt',
      'tiles/edp_excluded_areas/8/130/85.json',
      'tiles/lpa_boundaries/12/2048/1361.mvt',
      'aerial_proxy/15/16367',
      'aerial_proxy/a/b/c',
      'aerial_proxy/15/16367/10896.png',
      'aerial_proxy/15/16367/10896/extra',
      uncachedAerialTilePath
    ])('rejects non-tile path %s', (path) => {
      expect(isCacheableTilePath(path)).toBe(false)
    })
  })

  describe('isAerialTilePath', () => {
    // Every zoom counts as aerial — the zoom window only gates Redis caching.
    it.each([
      'aerial_proxy/7/63/42',
      'aerial_proxy/8/127/85',
      aerialTilePath,
      'aerial_proxy/14/8183/5448',
      uncachedAerialTilePath
    ])('accepts aerial path %s', (path) => {
      expect(isAerialTilePath(path)).toBe(true)
    })

    it.each([
      '',
      'tiles/edp_boundaries/8/130/85.mvt',
      'aerial_proxy/15/16367',
      'aerial_proxy/a/b/c',
      'aerial_proxy/15/16367/10896.png',
      'aerial_proxy/15/16367/10896/extra'
    ])('rejects non-aerial path %s', (path) => {
      expect(isAerialTilePath(path)).toBe(false)
    })
  })

  describe('getCachedTile', () => {
    it('reads the prefixed key as a buffer', async () => {
      const buffer = Buffer.from('tile')
      mockClient.getBuffer.mockResolvedValue(buffer)

      const result = await getCachedTile('tiles/edp_boundaries/8/130/85.mvt')

      expect(buildRedisClient).toHaveBeenCalledWith({
        host: 'localhost'
      })
      expect(mockClient.getBuffer).toHaveBeenCalledWith(
        'tile:tiles/edp_boundaries/8/130/85.mvt'
      )
      expect(result).toBe(buffer)
    })

    it('reuses a single redis client across calls', async () => {
      await getCachedTile('tiles/edp_boundaries/8/130/85.mvt')
      await getCachedTile('tiles/edp_boundaries/8/130/86.mvt')

      expect(buildRedisClient).toHaveBeenCalledTimes(1)
    })

    it('returns null and logs when redis throws', async () => {
      const err = new Error('down')
      mockClient.getBuffer.mockRejectedValue(err)

      const result = await getCachedTile('tiles/edp_boundaries/8/130/85.mvt')

      expect(result).toBeNull()
      expect(mockLogger.error).toHaveBeenCalledWith(err, expect.any(String))
    })
  })

  describe('setCachedTile', () => {
    it('writes the buffer with the configured TTL', async () => {
      const buffer = Buffer.from('tile')

      await setCachedTile('tiles/edp_boundaries/8/130/85.mvt', buffer)

      expect(mockClient.set).toHaveBeenCalledWith(
        'tile:tiles/edp_boundaries/8/130/85.mvt',
        buffer,
        'EX',
        86400
      )
    })

    it('writes the buffer with a TTL chosen by the caller', async () => {
      const buffer = Buffer.from('sea')
      const ttlSeconds = 3600

      await setCachedTile('sea-mask/11/1033/670', buffer, { ttlSeconds })

      expect(mockClient.set).toHaveBeenCalledWith(
        'tile:sea-mask/11/1033/670',
        buffer,
        'EX',
        ttlSeconds
      )
    })

    it('writes an aerial tile under the shared tile: prefix', async () => {
      const buffer = Buffer.from('aerial')

      await setCachedTile(uncachedAerialTilePath, buffer)

      expect(mockClient.set).toHaveBeenCalledWith(
        'tile:aerial_proxy/15/16367/10896',
        buffer,
        'EX',
        86400
      )
    })

    it('swallows and logs redis write errors', async () => {
      const err = new Error('down')
      mockClient.set.mockRejectedValue(err)

      await expect(
        setCachedTile('tiles/edp_boundaries/8/130/85.mvt', Buffer.from('x'))
      ).resolves.toBeUndefined()
      expect(mockLogger.error).toHaveBeenCalledWith(err, expect.any(String))
    })
  })

  describe('clearTileCache', () => {
    it('returns 0 when no tile keys exist', async () => {
      mockClient.scanStream.mockReturnValue(makeScanStream([]))

      const result = await clearTileCache()

      expect(mockClient.scanStream).toHaveBeenCalledWith({
        match: 'nrf-frontend:tile:*',
        count: 100
      })
      expect(mockClient.del).not.toHaveBeenCalled()
      expect(result).toBe(0)
    })

    it('deletes all tile keys and returns the count', async () => {
      const rawKeys = [
        'nrf-frontend:tile:tiles/edp_boundaries/8/128/84.mvt',
        'nrf-frontend:tile:tiles/edp_boundaries/8/129/84.mvt'
      ]
      mockClient.scanStream.mockReturnValue(makeScanStream([rawKeys]))
      mockClient.del.mockResolvedValue(1)

      const result = await clearTileCache()

      expect(mockClient.del).toHaveBeenCalledWith(
        'tile:tiles/edp_boundaries/8/128/84.mvt'
      )
      expect(mockClient.del).toHaveBeenCalledWith(
        'tile:tiles/edp_boundaries/8/129/84.mvt'
      )
      expect(result).toBe(2)
    })

    it('deletes aerial tiles alongside vector tiles', async () => {
      mockClient.scanStream.mockReturnValue(
        makeScanStream([
          [
            'nrf-frontend:tile:tiles/edp_boundaries/8/128/84.mvt',
            'nrf-frontend:tile:aerial_proxy/15/16367/10896',
            'nrf-frontend:tile:aerial_proxy/15/16368/10896'
          ]
        ])
      )
      mockClient.del.mockResolvedValue(1)

      const result = await clearTileCache()

      expect(mockClient.del).toHaveBeenCalledWith(
        'tile:aerial_proxy/15/16367/10896'
      )
      expect(mockClient.del).toHaveBeenCalledWith(
        'tile:aerial_proxy/15/16368/10896'
      )
      expect(result).toBe(3)
    })

    it('strips the redis key prefix before calling del', async () => {
      mockClient.scanStream.mockReturnValue(
        makeScanStream([
          ['nrf-frontend:tile:tiles/edp_boundaries/10/512/341.mvt']
        ])
      )
      mockClient.del.mockResolvedValue(1)

      await clearTileCache()

      expect(mockClient.del).toHaveBeenCalledWith(
        'tile:tiles/edp_boundaries/10/512/341.mvt'
      )
    })

    it('accumulates keys across multiple scan batches', async () => {
      mockClient.scanStream.mockReturnValue(
        makeScanStream([
          ['nrf-frontend:tile:tiles/edp_boundaries/8/128/84.mvt'],
          ['nrf-frontend:tile:tiles/edp_boundaries/8/129/84.mvt']
        ])
      )
      mockClient.del.mockResolvedValue(1)

      const result = await clearTileCache()

      expect(mockClient.del).toHaveBeenCalledWith(
        'tile:tiles/edp_boundaries/8/128/84.mvt'
      )
      expect(mockClient.del).toHaveBeenCalledWith(
        'tile:tiles/edp_boundaries/8/129/84.mvt'
      )
      expect(result).toBe(2)
    })

    it('logs the count of deleted keys', async () => {
      mockClient.scanStream.mockReturnValue(
        makeScanStream([
          ['nrf-frontend:tile:tiles/edp_boundaries/8/128/84.mvt']
        ])
      )
      mockClient.del.mockResolvedValue(1)

      await clearTileCache()

      expect(mockLogger.info).toHaveBeenCalledWith(
        { event: { action: 'tile-cache-clear' } },
        'Tile cache cleared, keys deleted: 1'
      )
    })

    it('fans scan and delete across all master nodes on a cluster client', async () => {
      const node1 = { scanStream: vi.fn(), del: vi.fn().mockResolvedValue(1) }
      const node2 = { scanStream: vi.fn(), del: vi.fn().mockResolvedValue(1) }
      node1.scanStream.mockReturnValue(
        makeScanStream([
          ['nrf-frontend:tile:tiles/edp_boundaries/8/128/84.mvt']
        ])
      )
      node2.scanStream.mockReturnValue(
        makeScanStream([
          ['nrf-frontend:tile:tiles/edp_boundaries/8/129/84.mvt']
        ])
      )
      mockClient.nodes = vi.fn().mockReturnValue([node1, node2])

      const result = await clearTileCache()

      expect(mockClient.nodes).toHaveBeenCalledWith('master')
      expect(node1.del).toHaveBeenCalledWith(
        'nrf-frontend:tile:tiles/edp_boundaries/8/128/84.mvt'
      )
      expect(node2.del).toHaveBeenCalledWith(
        'nrf-frontend:tile:tiles/edp_boundaries/8/129/84.mvt'
      )
      expect(result).toBe(2)

      delete mockClient.nodes
    })
  })
})
