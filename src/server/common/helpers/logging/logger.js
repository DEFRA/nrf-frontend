import { buildLogger } from '@defra/nrf-library'

import { getLoggerOptions } from './logger-options.js'

let logger

/**
 * The service's logger, built from config the first time this is called
 * (usually when a module that logs is imported) and then shared.
 * @returns {import('pino').Logger} The logger
 */
function createLogger() {
  logger ??= buildLogger(getLoggerOptions())
  return logger
}

export { createLogger }
