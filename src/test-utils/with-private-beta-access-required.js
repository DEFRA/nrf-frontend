import { config } from '../config/config.js'

/**
 * Runs requests with the private beta gate on. The gate is off in tests, so a
 * test of it turns it on for just the requests under test.
 * @template T
 * @param {() => Promise<T>} makeRequests
 * @returns {Promise<T>} what makeRequests returns
 */
export const withPrivateBetaAccessRequired = async (makeRequests) => {
  config.set('privateBeta.accessRequired', true)
  try {
    return await makeRequests()
  } finally {
    config.set('privateBeta.accessRequired', false)
  }
}
