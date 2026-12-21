import { describe, it, expect } from 'vitest'
import {
  clientIpAddress,
  otherClientIpAddress,
  proxyIpAddress,
  spoofedIpAddress
} from '../../../test-utils/fixtures/ip-addresses.js'
import { getClientIp } from './get-client-ip.js'

describe('getClientIp', () => {
  it.each([
    // [what it returns, options, the X-Forwarded-For header, the expected address]
    [
      'the first X-Forwarded-For entry when present',
      undefined,
      `${clientIpAddress}, ${otherClientIpAddress}`,
      clientIpAddress
    ],
    [
      'the first entry with the whitespace around it trimmed',
      undefined,
      `  ${clientIpAddress}  , ${otherClientIpAddress}`,
      clientIpAddress
    ],
    [
      'remoteAddress when X-Forwarded-For is absent',
      undefined,
      undefined,
      proxyIpAddress
    ],
    [
      'a single X-Forwarded-For value with no comma',
      undefined,
      clientIpAddress,
      clientIpAddress
    ],
    [
      'the last X-Forwarded-For entry when told to trust the proxy, which the caller cannot choose',
      { trustProxy: true },
      `${spoofedIpAddress}, ${clientIpAddress}`,
      clientIpAddress
    ],
    [
      'the last entry with the whitespace around it trimmed when told to trust the proxy',
      { trustProxy: true },
      `${spoofedIpAddress},   ${clientIpAddress}  `,
      clientIpAddress
    ],
    [
      'remoteAddress when X-Forwarded-For is absent and it is told to trust the proxy',
      { trustProxy: true },
      undefined,
      proxyIpAddress
    ],
    [
      'remoteAddress when the last entry is empty and it is told to trust the proxy',
      { trustProxy: true },
      `${spoofedIpAddress}, `,
      proxyIpAddress
    ],
    [
      'a single X-Forwarded-For value with no comma when told to trust the proxy',
      { trustProxy: true },
      clientIpAddress,
      clientIpAddress
    ]
  ])('returns %s', (_outcome, options, forwardedFor, expected) => {
    const request = {
      headers:
        forwardedFor === undefined ? {} : { 'x-forwarded-for': forwardedFor },
      info: { remoteAddress: proxyIpAddress }
    }

    expect(getClientIp(request, options)).toBe(expected)
  })
})
