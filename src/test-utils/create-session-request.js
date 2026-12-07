import { createMockRequest } from './create-mock-request.js'
import { createMockYar } from './create-mock-yar.js'

/**
 * A mock request whose session starts with the given contents.
 * @param {object} [params]
 * @param {Record<string, unknown>} [params.session] - starting session contents
 * @param {Record<string, unknown>} [params.overrides] - extra request properties
 * @returns {import('@hapi/hapi').Request} a mock request with a working yar session; only the fields the code under test reads are real
 */
export const createSessionRequest = ({ session = {}, ...overrides } = {}) =>
  createMockRequest({ yar: createMockYar(session), ...overrides })
