import Wreck from '@hapi/wreck'
import Boom from '@hapi/boom'
import joi from 'joi'
import {
  buildServiceHeaders,
  CAPACITY_OUTCOMES,
  getRequestFromService
} from '@defra/nrf-library'
import { config } from '../../../config/config.js'
import { statusCodes } from '../constants/status-codes.js'
import { createLogger } from '../helpers/logging/logger.js'

const logger = createLogger()

const COMMITMENT_CERTIFICATE_CREATED = 'created'

/**
 * What Wreck resolves with.
 * @typedef {object} WreckResponse
 * @property {import('http').IncomingMessage} res
 * @property {unknown} payload
 */

/**
 * Build headers for backend calls: trace header, any extra headers, and the
 * service-to-service x-api-key when configured.
 * @param {Record<string, string>} [extraHeaders]
 * @returns {Record<string, string>}
 */
export const backendHeaders = (extraHeaders) =>
  buildServiceHeaders({
    traceHeaderName: config.get('tracing.header'),
    serviceKey: config.get('backend.apiKey'),
    extraHeaders
  })

export const getRequestFromBackend = async ({
  endpointPath,
  headers: extraHeaders
}) =>
  getRequestFromService({
    url: `${config.get('backend').apiUrl}${endpointPath}`,
    headers: backendHeaders(extraHeaders),
    logger,
    errorMessage: 'GET request to backend failed'
  })

/**
 * Reads a quote. This does not check or spend a magic link token.
 * @param {{ reference: string }} options
 */
export const getQuoteFromBackend = async ({ reference }) =>
  getRequestFromBackend({ endpointPath: `/quotes/${reference}` })

/**
 * @typedef {object} EmailQuoteLinkResult
 * @property {boolean} matched - a quote exists for the NRL reference and email
 * @property {boolean} committed - the matched quote has already been committed
 */

/**
 * Asks the backend to email a magic link for the quote with this NRL reference
 * and email address. The backend sends nothing unless both match, nor when the
 * matched quote has already been committed.
 * @param {{ nrlReference: string, email: string }} params
 * @returns {Promise<EmailQuoteLinkResult>} a link was sent only when a quote
 * matched and is not committed
 */
export const requestEmailQuoteLinkFromBackend = async ({
  nrlReference,
  email
}) => {
  const { payload } = await postRequestToBackend({
    endpointPath: '/quotes/email-quote-link',
    payload: { reference: nrlReference, email }
  })
  return { matched: payload.matched, committed: payload.committed }
}

/**
 * Spends a single-use magic link token. The token goes in the body so it is not
 * recorded in access logs.
 * @param {{ reference: string, token: string }} params
 * @returns {Promise<string>} the access status: valid, invalid, expired or not_found
 */
export const redeemEmailQuoteLinkToken = async ({ reference, token }) => {
  const { payload } = await postRequestToBackend({
    endpointPath: `/quotes/${reference}/redeem-token`,
    payload: { token }
  })
  return payload.accessStatus
}

/**
 * What the backend found when it compared the current quote with the original
 * quote a reference names.
 * @typedef {object} QuoteComparison
 * @property {boolean} originalFound false when the backend has no committed quote for the original reference
 * @property {boolean} [boundariesMatch] whether the current boundary matches the original quote's saved one
 * @property {number} [originalHousingUnits] the housing units on the original commitment certificate
 * @property {boolean} [originalCoversUnits] whether the original certificate is for at least the current quote's housing units. Absent from a backend released before it could decide
 */

/**
 * The original quote, and the current boundary and units to compare with it.
 * @typedef {object} OriginalQuoteComparisonParams
 * @property {string} originalReference
 * @property {import('../types/boundary.js').GeoJson} currentBoundaryGeoJson
 * @property {number | string} [currentHousingUnits]
 */

/**
 * Asks the backend whether a boundary matches the saved boundary of the original quote, and whether that quote's commitment certificate covers the quote's housing units.
 * @param {OriginalQuoteComparisonParams} params
 * currentBoundaryGeoJson is the WGS84 geometry, in the shape the backend returns saved boundaries. currentHousingUnits is left out when the quote has none, so the backend does not decide whether the original certificate covers it
 * @returns {Promise<QuoteComparison>}
 */
export const compareQuoteBoundariesInBackend = async ({
  originalReference,
  currentBoundaryGeoJson,
  currentHousingUnits
}) => {
  try {
    const { payload } = await postRequestToBackend({
      endpointPath: '/quotes/compare-boundaries',
      payload: {
        originalReference,
        currentBoundaryGeoJson,
        currentHousingUnits
      }
    })
    return {
      originalFound: true,
      boundariesMatch: payload.boundariesMatch,
      originalHousingUnits: payload.originalHousingUnits,
      originalCoversUnits: payload.originalCoversUnits
    }
  } catch (error) {
    if (error.output?.statusCode === statusCodes.notFound) {
      return { originalFound: false }
    }
    throw error
  }
}

/**
 * @typedef {typeof import('@defra/nrf-library').CAPACITY_OUTCOMES} CapacityOutcomes
 * @typedef {CapacityOutcomes[keyof CapacityOutcomes]} CapacityOutcome
 */

/**
 * @typedef {object} CapacityCheckPayload
 * @property {number} housingUnits
 * @property {string} [originalNrlReference]
 * @property {number} edpId
 */

const capacityCheckResponseSchema = joi
  .object({
    outcome: joi
      .string()
      .valid(...Object.values(CAPACITY_OUTCOMES))
      .required()
  })
  .unknown()

/**
 * Asks the backend whether the EDP has capacity left for a request to use.
 * Send the original NRL reference for an amendment of a committed original,
 * so only the units it adds are checked. The check holds no capacity.
 * @param {CapacityCheckPayload} params
 * @returns {Promise<CapacityOutcome>}
 * @throws {Boom.Boom} bad gateway when the backend returns an unknown outcome,
 * so the user is never let on without a known outcome
 */
export const checkCapacityInBackend = async ({
  housingUnits,
  originalNrlReference,
  edpId
}) => {
  const { payload } = await postRequestToBackend({
    endpointPath: '/capacity/check',
    payload: { housingUnits, originalNrlReference, edpId }
  })
  const { error, value } = capacityCheckResponseSchema.validate(payload)
  if (error) {
    logger.error(error, 'Capacity check returned an unknown outcome')
    throw Boom.badGateway('Capacity check returned an unknown outcome')
  }
  return value.outcome
}

/**
 * Exchanges a spent magic link token for a new magic link, emailed to the
 * quote owner. Holding the old token is what allows the address to be returned.
 * @param {{ reference: string, token: string }} params
 * @returns {Promise<{ matched: boolean, email?: string }>} matched is false when
 * the token is not a spent token for this quote
 */
export const requestNewEmailQuoteLinkFromBackend = async ({
  reference,
  token
}) => {
  const { payload } = await postRequestToBackend({
    endpointPath: `/quotes/${reference}/resend-link`,
    payload: { token }
  })
  return payload
}

export const postRequestToBackend = async ({ endpointPath, payload }) => {
  try {
    const url = `${config.get('backend').apiUrl}${endpointPath}`
    const response = await Wreck.post(url, {
      payload,
      json: true,
      headers: backendHeaders()
    })
    return response
  } catch (error) {
    logger.error(error, 'POST request to backend failed')
    throw error
  }
}

/**
 * Asks whether an email is on an internal staff allow-list. The email goes in
 * the body so it is not recorded in access logs. A 400 means the backend
 * rejected the email as invalid, so it cannot be on the allow-list; other
 * failures are rethrown.
 * @param {{ accessType: string, email: string }} params
 * @returns {Promise<boolean>}
 */
export const hasInternalStaffAccessInBackend = async ({
  accessType,
  email
}) => {
  try {
    const { payload } = await postRequestToBackend({
      endpointPath: '/internal-staff-access/check',
      payload: { accessType, email }
    })
    return payload.hasAccess === true
  } catch (error) {
    if (error.output?.statusCode === statusCodes.badRequest) {
      return false
    }
    throw error
  }
}

/**
 * Asks whether an email address is on the private beta invite list, whatever
 * its case. The email goes in the body so it is not recorded in access logs.
 * A failure is thrown rather than answered with false: the caller shows the
 * error page, so access is never granted because the backend could not be asked.
 * @param {{ email: string }} params
 * @returns {Promise<boolean>}
 */
export const isInvitedToPrivateBeta = async ({ email }) => {
  const { payload } = await postRequestToBackend({
    endpointPath: '/private-beta-users/check',
    payload: { email }
  })
  return payload.hasAccess === true
}

/**
 * Sends a PATCH request to the backend. A failure is thrown but not logged, as
 * only the caller knows whether the backend's refusal is an expected outcome.
 * @param {{ endpointPath: string, payload: Record<string, unknown> }} params
 * @returns {Promise<WreckResponse>} the backend's response
 */
export const patchRequestToBackend = async ({ endpointPath, payload }) =>
  Wreck.patch(`${config.get('backend').apiUrl}${endpointPath}`, {
    payload,
    json: true,
    headers: backendHeaders()
  })

/**
 * Sends a DELETE request to the backend. Whatever went wrong upstream — the
 * resource was already deleted elsewhere (404) or the backend is down (5xx) —
 * the user sees the 500 error page, so every failure is wrapped as an internal
 * error rather than rethrown (a rethrown Wreck 404 would render the 404 page).
 * @param {{ endpointPath: string }} params
 * @returns {Promise<WreckResponse>} the backend's response
 */
export const deleteRequestToBackend = async ({ endpointPath }) => {
  try {
    const url = `${config.get('backend').apiUrl}${endpointPath}`
    const response = await Wreck.delete(url, {
      json: true,
      headers: backendHeaders()
    })
    return response
  } catch (error) {
    // The endpoint path carries the quote reference — the only place it is
    // logged on this failure path, since the Wreck error holds just the
    // status and message
    logger.error(error, `DELETE request to backend failed for ${endpointPath}`)
    throw Boom.internal('DELETE request to backend failed', error)
  }
}

/**
 * Whether the backend refused the commitment certificate because the EDP does
 * not have enough capacity remaining.
 * @param {Boom.Boom<{ payload?: { outcome?: string } }>} error - the error Wreck threw
 * @returns {boolean}
 */
const isNotEnoughCapacity = (error) =>
  error.data?.payload?.outcome === CAPACITY_OUTCOMES.notEnoughCapacity

/**
 * Records that the commitment certificate has been created for the quote,
 * with the levy calculation the user accepted, which the backend adds to the
 * quote's calculation history, and the request to use answers, which it saves
 * on the quote. The backend checks the EDP's remaining capacity again first,
 * and creates nothing when there is not enough. The backend rejects a repeat
 * call, and whatever else went wrong upstream the user sees the 500 error
 * page, so every other failure is wrapped as an internal error.
 * @param {object} params
 * @param {string} params.reference
 * @param {import('./nrf-impact-assessor.js').LevyCalculation} params.levy the impact assessor's recalculation, as saved in the request to use session
 * @param {number} params.templateVersion the version of the certificate's wording it is shown with from now on
 * @param {import('../../request-to-use/helpers/build-request-to-use-answers/index.js').RequestToUseAnswers} params.answers
 * @returns {Promise<'created' | 'not_enough_capacity'>}
 */
export const createCommitmentCertificateInBackend = async ({
  reference,
  levy,
  templateVersion,
  answers
}) => {
  try {
    await patchRequestToBackend({
      endpointPath: `/quotes/${reference}/commitment-certificate`,
      payload: {
        createCommitmentCertificate: true,
        levy,
        templateVersion,
        ...answers
      }
    })
    return COMMITMENT_CERTIFICATE_CREATED
  } catch (error) {
    if (isNotEnoughCapacity(error)) {
      logger.info(
        { event: { action: 'commitment-certificate-refused' } },
        `Commitment certificate refused for ${reference}: not enough capacity`
      )
      return CAPACITY_OUTCOMES.notEnoughCapacity
    }
    logger.error(
      error,
      `Commitment certificate request to backend failed for ${reference}`
    )
    throw Boom.internal(
      'Commitment certificate request to backend failed',
      error
    )
  }
}
