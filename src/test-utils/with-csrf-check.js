import { config } from '../config/config.js'

/**
 * Runs requests with the CSRF check on. The check is skipped in tests, so a
 * test that needs it turns it on for just the requests under test.
 * @template T
 * @param {() => Promise<T>} makeRequests
 * @returns {Promise<T>} what makeRequests returns
 */
export const withCsrfCheck = async (makeRequests) => {
  config.set('isTest', false)
  try {
    return await makeRequests()
  } finally {
    config.set('isTest', true)
  }
}
