import { Redis } from 'ioredis'

/**
 * A Redis client that cannot reach any server and rejects every command, for
 * a test of what the service does when its store cannot be reached. It gives
 * up after one connection attempt, so a test needs no cleanup.
 * @returns {import('ioredis').Redis}
 */
export const unreachableRedis = () => {
  const client = new Redis({
    host: '127.0.0.1',
    port: 1,
    lazyConnect: true,
    enableOfflineQueue: false,
    retryStrategy: () => null
  })
  // Its one failed connection attempt is the point of this client, not an error to report
  client.on('error', () => null)
  return client
}
