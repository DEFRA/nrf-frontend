import { describe, it, expect } from 'vitest'
import {
  clientIpAddress,
  otherClientIpAddress,
  proxyIpAddress,
  spoofedIpAddress
} from '../../../test-utils/fixtures/ip-addresses.js'
import { getClientIp } from './get-client-ip.js'

/**
 * A forwarded request, and the address it should give.
 * @typedef {object} ClientIpCase
 * @property {boolean} [trustProxy]
 * @property {string} [forwardedFor]
 * @property {string} expected
 */

describe('getClientIp', () => {
  it.each([
    {
      outcome: 'the first X-Forwarded-For entry when present',
      forwardedFor: `${clientIpAddress}, ${otherClientIpAddress}`,
      expected: clientIpAddress
    },
    {
      outcome: 'the first entry with the whitespace around it trimmed',
      forwardedFor: `  ${clientIpAddress}  , ${otherClientIpAddress}`,
      expected: clientIpAddress
    },
    {
      outcome: 'remoteAddress when X-Forwarded-For is absent',
      forwardedFor: undefined,
      expected: proxyIpAddress
    },
    {
      outcome: 'a single X-Forwarded-For value with no comma',
      forwardedFor: clientIpAddress,
      expected: clientIpAddress
    },
    {
      outcome:
        'the last X-Forwarded-For entry when told to trust the proxy, which the caller cannot choose',
      trustProxy: true,
      forwardedFor: `${spoofedIpAddress}, ${clientIpAddress}`,
      expected: clientIpAddress
    },
    {
      outcome:
        'the last entry with the whitespace around it trimmed when told to trust the proxy',
      trustProxy: true,
      forwardedFor: `${spoofedIpAddress},   ${clientIpAddress}  `,
      expected: clientIpAddress
    },
    {
      outcome:
        'remoteAddress when X-Forwarded-For is absent and it is told to trust the proxy',
      trustProxy: true,
      forwardedFor: undefined,
      expected: proxyIpAddress
    },
    {
      outcome:
        'remoteAddress when the last entry is empty and it is told to trust the proxy',
      trustProxy: true,
      forwardedFor: `${spoofedIpAddress}, `,
      expected: proxyIpAddress
    },
    {
      outcome:
        'a single X-Forwarded-For value with no comma when told to trust the proxy',
      trustProxy: true,
      forwardedFor: clientIpAddress,
      expected: clientIpAddress
    }
  ])(
    'returns $outcome',
    /**
     * @param {ClientIpCase} params
     */
    ({ trustProxy, forwardedFor, expected }) => {
      const request = {
        headers:
          forwardedFor === undefined ? {} : { 'x-forwarded-for': forwardedFor },
        info: { remoteAddress: proxyIpAddress }
      }

      expect(getClientIp({ request, trustProxy })).toBe(expected)
    }
  )
})
