// Addresses from the ranges kept for documentation, so no test can name a real one

/** The address a caller connects from. */
export const clientIpAddress = '203.0.113.10'

/** A second caller, to show that one address's limit leaves another alone. */
export const otherClientIpAddress = '203.0.113.11'

// Each test file that submits the access page makes its attempts from an
// address of its own: the counts live in the shared test Redis, and test
// files run in parallel

/** The address the access page's submit tests make their attempts from. */
export const accessPageSubmitTestsAddress = '203.0.113.12'

/** The address the access page's page tests make their attempts from. */
export const accessPageTestsAddress = '203.0.113.13'

/** The address the private beta gate tests enter the invited address from. */
export const accessGateTestsAddress = '203.0.113.14'

/** The address the cookies page tests enter the invited address from. */
export const cookiesPageTestsAddress = '203.0.113.15'

/** Addresses a caller puts in X-Forwarded-For itself, one on each attempt, to look like a different caller every time. */
export const spoofedIpAddresses = [
  '192.0.2.1',
  '192.0.2.2',
  '192.0.2.3',
  '192.0.2.4'
]

/** An address a caller puts in X-Forwarded-For itself, to look like someone else. */
export const spoofedIpAddress = spoofedIpAddresses[0]

/** The proxy between callers and the service. */
export const proxyIpAddress = '198.51.100.1'
