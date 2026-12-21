/**
 * Returns the client IP address to rate-limit by.
 *
 * Behind a reverse proxy (as on CDP) request.info.remoteAddress is the
 * proxy's address, not the caller's, so the address is read from
 * X-Forwarded-For. A caller can send that header itself, and every proxy
 * appends the address it saw: the first entry is the caller's choice, and the
 * last is the one the proxy next to the service added.
 *
 * @param {{ request: import('@hapi/hapi').Request, trustProxy?: boolean }} params request: the request to find the caller of; trustProxy: the last entry, which a caller cannot choose, for a limit that a forged header must not dodge
 * @returns {string}
 */
export const getClientIp = ({ request, trustProxy = false }) => {
  const entries = request.headers['x-forwarded-for']?.split(',')
  if (trustProxy) {
    return entries?.at(-1).trim() || request.info.remoteAddress
  }
  return entries?.[0].trim() ?? request.info.remoteAddress
}
