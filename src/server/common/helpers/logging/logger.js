import { buildLogger } from '@defra/nrf-library'

import { getLoggerOptions } from './logger-options.js'

let logger

/**
 * The service's logger, built from config on first use and then shared.
 * @returns {import('pino').Logger} The logger
 */
function createLogger() {
  logger ??= buildLogger(getLoggerOptions())
  return logger
}

export { createLogger }
