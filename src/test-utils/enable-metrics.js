import { afterEach, beforeEach } from 'vitest'

import { config } from '../config/config.js'

/**
 * Switches the metrics counter on for each test of the block that calls this,
 * and off again afterwards, so a test can assert what was counted. The
 * library's AWS boundary must be mocked for that, with `mockAwsEmbeddedMetrics`.
 * @returns {void}
 */
export const enableMetrics = () => {
  beforeEach(() => {
    config.set('isMetricsEnabled', true)
  })

  afterEach(() => {
    config.set('isMetricsEnabled', false)
  })
}
