import { vi } from 'vitest'

/**
 * The logger's methods, as spies.
 * @typedef {object} MockLogger
 * @property {import('vitest').Mock} debug
 * @property {import('vitest').Mock} info
 * @property {import('vitest').Mock} warn
 * @property {import('vitest').Mock} error
 */

/**
 * The app's logger as a set of spies, for a test that asserts what was
 * logged. Give it to the code under test by mocking the logger module with
 * `mockLoggerModule`. Both must be loaded by a dynamic import, because the
 * `vi.mock` factory that uses them is hoisted above the static imports:
 *
 * `vi.mock(import('<path>/logging/logger.js'), async () => (await import('<path>/test-utils/mock-logger.js')).mockLoggerModule())`
 *
 * @type {MockLogger}
 */
export const mockLogger = {
  debug: vi.fn(),
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn()
}

/**
 * What the logger module is replaced with: its `createLogger` returns the spies.
 * @returns {Promise<{ createLogger: () => typeof mockLogger }>}
 */
export const mockLoggerModule = async () => ({
  createLogger: () => mockLogger
})
