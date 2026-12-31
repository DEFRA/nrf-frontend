import { onTestFinished } from 'vitest'

import { config } from '../config/config.js'

/**
 * Sets config values for the running test, putting back the old ones when it
 * finishes. Works in a `beforeEach` too.
 * @param {Record<string, unknown>} values - each setting's value, by its key
 * @returns {void}
 */
export const setConfig = (values) => {
  for (const [key, value] of Object.entries(values)) {
    const original = config.get(key)
    config.set(key, value)
    onTestFinished(() => config.set(key, original))
  }
}
