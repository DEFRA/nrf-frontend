import { describe, it, expect, vi } from 'vitest'
import { HttpResponse } from 'msw'
import {
  CAPACITY_OUTCOMES,
  INTERNAL_STAFF_ACCESS_TYPES
} from '@defra/nrf-library'
import { staffEmail } from '../../../test-utils/fixtures/internal-staff-access.js'
import { mockUser } from '../../../test-utils/fixtures/mock-user.js'
import { serviceApiKey } from '../../../test-utils/fixtures/service-api-key.js'
import {
  captureRequests,
  unreachable,
  unreachableMessage
} from '../../../test-utils/msw-capture.js'
import { setConfig } from '../../../test-utils/set-config.js'
import { setupMswServer } from '../../../test-utils/setup-msw-server.js'
import { config } from '../../../config/config.js'
import {
  boundaryGeojsonWithEdp,
  edpId
} from '../../../test-utils/fixtures/boundary-geojson.js'
import {
  notEnoughCapacityOutcome,
  notEnoughCapacityResponse
} from '../../../test-utils/fixtures/capacity-outcome.js'
import { recalculatedLevy } from '../../../test-utils/fixtures/levy.js'
import {
  certificateTemplateVersion,
  changedHousingUnits,
  fullQuote,
  originalHousingUnits,
  originalNrlReference
} from '../../../test-utils/fixtures/quote.js'
import {
  getRequestFromBackend,
  getQuoteFromBackend,
  postRequestToBackend,
  patchRequestToBackend,
  createCommitmentCertificateInBackend,
  compareQuoteBoundariesInBackend,
  hasInternalStaffAccessInBackend,
  checkCapacityInBackend
} from './nrf-backend.js'

const backendUrl = config.get('backend').apiUrl

const mockLogger = vi.hoisted(() => ({
  error: vi.fn(),
  info: vi.fn(),
  warn: vi.fn()
}))

vi.mock('../helpers/logging/logger.js', () => ({
  createLogger: () => mockLogger
}))

const mswServer = setupMswServer()

/**
 * Stubs a backend endpoint, recording the requests to it.
 * @param {'get' | 'post' | 'patch'} method
 * @param {string} path
 * @param {() => Response} [respond] - an empty JSON object unless given
 * @returns {import('../../../test-utils/msw-capture.js').CapturedRequest[]} the requests received
 */
const stubBackend = (method, path, respond) =>
  captureRequests({ mswServer, method, url: `${backendUrl}${path}`, respond })

const answer = (payload) => () => HttpResponse.json(payload)
const failWith = (status) => () => HttpResponse.json({}, { status })

describe('nrf-backend service', () => {
  describe('compareQuoteBoundariesInBackend', () => {
    const comparePath = '/quotes/compare-boundaries'
    const currentBoundaryGeoJson = boundaryGeojsonWithEdp.boundaryGeometryWgs84
    const comparison = {
      originalReference: originalNrlReference,
      currentBoundaryGeoJson
    }

    it('should post the original reference, the current boundary and the current housing units, and return what the backend found', async () => {
      const found = {
        boundariesMatch: true,
        originalHousingUnits,
        originalCoversUnits: true
      }
      const requests = stubBackend('post', comparePath, answer(found))

      const result = await compareQuoteBoundariesInBackend({
        ...comparison,
        currentHousingUnits: changedHousingUnits
      })

      expect(requests[0].body).toEqual({
        ...comparison,
        currentHousingUnits: changedHousingUnits
      })
      expect(result).toEqual({ originalFound: true, ...found })
    })

    it('should return no decision on the housing units when the backend sends none', async () => {
      stubBackend(
        'post',
        comparePath,
        answer({ boundariesMatch: true, originalHousingUnits })
      )

      expect(await compareQuoteBoundariesInBackend(comparison)).toEqual({
        originalFound: true,
        boundariesMatch: true,
        originalHousingUnits,
        originalCoversUnits: undefined
      })
    })

    it('should report the original as not found when the backend responds 404', async () => {
      stubBackend('post', comparePath, failWith(404))

      expect(await compareQuoteBoundariesInBackend(comparison)).toEqual({
        originalFound: false
      })
    })

    it('should rethrow other backend errors', async () => {
      stubBackend('post', comparePath, failWith(502))

      await expect(
        compareQuoteBoundariesInBackend(comparison)
      ).rejects.toMatchObject({ output: { statusCode: 502 } })
    })
  })

  describe('getRequestFromBackend', () => {
    const endpointPath = '/quotes/123'

    it('should call the correct URL and return the response', async () => {
      const quote = { id: '123', status: 'ok' }
      stubBackend('get', endpointPath, answer(quote))

      const { payload } = await getRequestFromBackend({ endpointPath })

      expect(payload).toEqual(quote)
    })

    it('should send no tracing, API key or authorization header when it has none', async () => {
      const requests = stubBackend('get', endpointPath)

      await getRequestFromBackend({ endpointPath })

      const { headers } = requests[0]
      expect(headers.has(config.get('tracing.header'))).toBe(false)
      expect(headers.has('x-api-key')).toBe(false)
      expect(headers.has('authorization')).toBe(false)
    })

    it('should merge extra headers when provided', async () => {
      const authorization = 'Bearer my-secret-token'
      const requests = stubBackend('get', endpointPath)

      await getRequestFromBackend({
        endpointPath,
        headers: { Authorization: authorization }
      })

      expect(requests[0].headers.get('authorization')).toBe(authorization)
    })

    it('should include the x-api-key header when backend.apiKey is set', async () => {
      setConfig({ 'backend.apiKey': serviceApiKey })
      const requests = stubBackend('get', endpointPath)

      await getRequestFromBackend({ endpointPath })

      expect(requests[0].headers.get('x-api-key')).toBe(serviceApiKey)
    })

    it('should log and rethrow errors when the request fails', async () => {
      stubBackend('get', endpointPath, unreachable)

      await expect(getRequestFromBackend({ endpointPath })).rejects.toThrow(
        unreachableMessage
      )

      expect(mockLogger.error).toHaveBeenCalledWith(
        expect.any(Error),
        'GET request to backend failed'
      )
    })
  })

  describe('getQuoteFromBackend', () => {
    it('should read the quote with the reference', async () => {
      const { reference } = fullQuote
      stubBackend('get', `/quotes/${reference}`, answer({ reference }))

      const { payload } = await getQuoteFromBackend({ reference })

      expect(payload).toEqual({ reference })
    })
  })

  describe('postRequestToBackend', () => {
    const endpointPath = '/quotes'

    it('should call the correct URL with payload and return the response', async () => {
      const created = { id: '123', status: 'ok' }
      const requests = stubBackend('post', endpointPath, answer(created))

      const { payload } = await postRequestToBackend({
        endpointPath,
        payload: { foo: 'bar' }
      })

      expect(requests[0].body).toEqual({ foo: 'bar' })
      expect(payload).toEqual(created)
    })

    it('should not include the tracing header when no trace ID is present', async () => {
      const requests = stubBackend('post', endpointPath)

      await postRequestToBackend({ endpointPath, payload: {} })

      expect(requests[0].headers.has(config.get('tracing.header'))).toBe(false)
    })

    it('should log and rethrow errors when the request fails', async () => {
      stubBackend('post', endpointPath, unreachable)

      await expect(
        postRequestToBackend({ endpointPath, payload: {} })
      ).rejects.toThrow(unreachableMessage)

      expect(mockLogger.error).toHaveBeenCalledWith(
        expect.any(Error),
        'POST request to backend failed'
      )
    })
  })

  describe('checkCapacityInBackend', () => {
    const capacityPath = '/capacity/check'
    const capacityCheck = { housingUnits: 10, originalNrlReference, edpId }

    it('should post the units, original NRL reference and EDP and return the outcome', async () => {
      const outcome = CAPACITY_OUTCOMES.notEnoughCapacity
      const requests = stubBackend('post', capacityPath, answer({ outcome }))

      expect(await checkCapacityInBackend(capacityCheck)).toBe(outcome)
      expect(requests[0].body).toEqual(capacityCheck)
    })

    it.each([
      ['an unknown outcome', { outcome: 'maybe' }],
      ['no outcome', {}]
    ])(
      'should throw a bad gateway when the backend returns %s',
      async (_, payload) => {
        stubBackend('post', capacityPath, answer(payload))

        await expect(
          checkCapacityInBackend(capacityCheck)
        ).rejects.toMatchObject({ output: { statusCode: 502 } })
      }
    )
  })

  describe('hasInternalStaffAccessInBackend', () => {
    const accessPath = '/internal-staff-access/check'
    const accessCheck = {
      accessType: INTERNAL_STAFF_ACCESS_TYPES.commitmentCertificate,
      email: staffEmail
    }

    it.each([true, false])(
      'should post the email in the body and return hasAccess %s',
      async (hasAccess) => {
        const requests = stubBackend('post', accessPath, answer({ hasAccess }))

        expect(await hasInternalStaffAccessInBackend(accessCheck)).toBe(
          hasAccess
        )
        expect(requests[0].body).toEqual(accessCheck)
      }
    )

    it('should return false when the backend rejects the email as invalid', async () => {
      stubBackend('post', accessPath, failWith(400))

      expect(await hasInternalStaffAccessInBackend(accessCheck)).toBe(false)
    })

    it('should rethrow any other backend failure', async () => {
      stubBackend('post', accessPath, failWith(502))

      await expect(
        hasInternalStaffAccessInBackend(accessCheck)
      ).rejects.toMatchObject({ output: { statusCode: 502 } })
    })
  })

  describe('patchRequestToBackend', () => {
    const endpointPath = '/users/user-123'

    it('should call the correct URL with payload and return the response', async () => {
      const payload = { email: mockUser.email }
      const requests = stubBackend(
        'patch',
        endpointPath,
        () => new HttpResponse(null, { status: 204 })
      )

      const { res } = await patchRequestToBackend({ endpointPath, payload })

      expect(requests[0].body).toEqual(payload)
      expect(res.statusCode).toBe(204)
    })

    it('should rethrow errors for the caller to log when the request fails', async () => {
      stubBackend('patch', endpointPath, unreachable)

      await expect(
        patchRequestToBackend({ endpointPath, payload: {} })
      ).rejects.toThrow(unreachableMessage)

      expect(mockLogger.error).not.toHaveBeenCalled()
    })
  })

  describe('createCommitmentCertificateInBackend', () => {
    const { reference } = fullQuote
    const certificatePath = `/quotes/${reference}/commitment-certificate`
    const commitment = {
      levy: recalculatedLevy,
      templateVersion: certificateTemplateVersion
    }

    it('should send the levy calculation with the commitment and report the certificate created', async () => {
      const requests = stubBackend('patch', certificatePath)

      const outcome = await createCommitmentCertificateInBackend({
        reference,
        ...commitment
      })

      expect(outcome).toBe('created')
      expect(requests[0].body).toEqual({
        createCommitmentCertificate: true,
        ...commitment
      })
    })

    it('should report not enough capacity when the backend refuses the units', async () => {
      stubBackend('patch', certificatePath, () =>
        HttpResponse.json(notEnoughCapacityResponse, { status: 422 })
      )

      expect(
        await createCommitmentCertificateInBackend({ reference, ...commitment })
      ).toBe(notEnoughCapacityOutcome)
      expect(mockLogger.error).not.toHaveBeenCalled()
      expect(mockLogger.info).toHaveBeenCalledWith(
        { event: { action: 'commitment-certificate-refused' } },
        `Commitment certificate refused for ${reference}: not enough capacity`
      )
    })

    it('should log the quote reference and throw an internal error when the request fails', async () => {
      stubBackend('patch', certificatePath, unreachable)

      await expect(
        createCommitmentCertificateInBackend({ reference, ...commitment })
      ).rejects.toThrow('Commitment certificate request to backend failed')

      expect(mockLogger.error).toHaveBeenCalledWith(
        expect.any(Error),
        `Commitment certificate request to backend failed for ${reference}`
      )
    })
  })
})
