/**
 * Forgets what the private beta rate limiter has counted for each address, so
 * that a test starts with nothing counted.
 * @param {{ server: import('@hapi/hapi').Server, addresses: string[] }} params addresses: the client addresses whose counts to forget
 * @returns {Promise<void>}
 */
export const clearPrivateBetaRateLimit = ({ server, addresses }) =>
  Promise.all(
    addresses.map((clientIp) =>
      server.app.privateBetaRateLimiter.delete(clientIp)
    )
  ).then(() => undefined)
