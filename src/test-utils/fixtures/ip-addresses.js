// Addresses from the ranges kept for documentation, so no test can name a real one

/** The address a caller connects from. */
export const clientIpAddress = '203.0.113.10'

/** A second caller, to show that one address's limit leaves another alone. */
export const otherClientIpAddress = '203.0.113.11'

/** An address a caller puts in X-Forwarded-For itself, to look like someone else. */
export const spoofedIpAddress = '192.0.2.1'

/** The proxy between callers and the service. */
export const proxyIpAddress = '198.51.100.1'
