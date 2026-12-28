import { describe, it, expect, vi } from 'vitest'
import Wreck from '@hapi/wreck'
import Boom from '@hapi/boom'
import {
  CAPACITY_OUTCOMES,
  INTERNAL_STAFF_ACCESS_TYPES
} from '@defra/nrf-library'
import { staffEmail } from '../../../test-utils/fixtures/internal-staff-access.js'
import { config } from '../../../config/config.js'
import { statusCodes } from '../constants/status-codes.js'
import {
  boundaryGeojsonWithEdp,
  edpId
} from '../../../test-utils/fixtures/boundary-geojson.js'
import { notEnoughCapacityOutcome } from '../../../test-utils/fixtures/capacity-outcome.js'
import { recalculatedLevy } from '../../../test-utils/fixtures/levy.js'
import {
  changedHousingUnits,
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

vi.mock('@hapi/wreck')

const mockLogger = vi.hoisted(() => ({
  error: vi.fn(),
  info: vi.fn(),
  warn: vi.fn()
}))

vi.mock('../helpers/logging/logger.js', () => ({
  createLogger: () => mockLogger
}))

describe('nrf-backend service', () => {
  describe('compareQuoteBoundariesInBackend', () => {
    const currentBoundaryGeoJson = boundaryGeojsonWithEdp.boundaryGeometryWgs84

    it('should post the original reference, the current boundary and the current housing units, and return what the backend found', async () => {
      vi.mocked(Wreck.post).mockResolvedValue({
        payload: {
          boundariesMatch: true,
          originalHousingUnits,
          originalCoversUnits: true
        }
      })

      const result = await compareQuoteBoundariesInBackend({
        originalReference: 'NRL-000001',
        currentBoundaryGeoJson,
        currentHousingUnits: changedHousingUnits
      })

      expect(Wreck.post).toHaveBeenCalledWith(
        `${backendUrl}/quotes/compare-boundaries`,
        {
          payload: {
            originalReference: 'NRL-000001',
            currentBoundaryGeoJson,
            currentHousingUnits: changedHousingUnits
          },
          json: true,
          headers: {}
        }
      )
      expect(result).toEqual({
        originalFound: true,
        boundariesMatch: true,
        originalHousingUnits,
        originalCoversUnits: true
      })
    })

    it('should return no decision on the housing units when the backend sends none', async () => {
      vi.mocked(Wreck.post).mockResolvedValue({
        payload: { boundariesMatch: true, originalHousingUnits }
      })

      const result = await compareQuoteBoundariesInBackend({
        originalReference: originalNrlReference,
        currentBoundaryGeoJson
      })

      expect(result).toEqual({
        originalFound: true,
        boundariesMatch: true,
        originalHousingUnits,
        originalCoversUnits: undefined
      })
    })

    it('should report the original as not found when the backend responds 404', async () => {
      vi.mocked(Wreck.post).mockRejectedValue(Boom.notFound())

      const result = await compareQuoteBoundariesInBackend({
        originalReference: 'NRL-000001',
        currentBoundaryGeoJson
      })

      expect(result).toEqual({ originalFound: false })
    })

    it('should rethrow other backend errors', async () => {
      vi.mocked(Wreck.post).mockRejectedValue(Boom.badGateway())

      await expect(
        compareQuoteBoundariesInBackend({
          originalReference: 'NRL-000001',
          currentBoundaryGeoJson
        })
      ).rejects.toThrow()
    })
  })

  describe('getRequestFromBackend', () => {
    it('should call the correct URL and return the response', async () => {
      const mockResponse = { payload: { id: '123', status: 'ok' } }
      vi.mocked(Wreck.get).mockResolvedValue(mockResponse)
      const result = await getRequestFromBackend({
        endpointPath: '/quotes/123'
      })

      expect(Wreck.get).toHaveBeenCalledWith(`${backendUrl}/quotes/123`, {
        json: true,
        headers: {}
      })
      expect(result).toBe(mockResponse)
    })

    it('should not include the tracing header when no trace ID is present', async () => {
      vi.mocked(Wreck.get).mockResolvedValue({ payload: {} })
      await getRequestFromBackend({ endpointPath: '/quotes/123' })

      const callArgs = vi.mocked(Wreck.get).mock.calls[0][1]
      expect(callArgs.headers).toEqual({})
    })

    it('should merge extra headers when provided', async () => {
      vi.mocked(Wreck.get).mockResolvedValue({ payload: {} })
      await getRequestFromBackend({
        endpointPath: '/quotes/123',
        headers: { Authorization: 'Bearer my-secret-token' }
      })

      expect(Wreck.get).toHaveBeenCalledWith(`${backendUrl}/quotes/123`, {
        json: true,
        headers: { Authorization: 'Bearer my-secret-token' }
      })
    })

    it('should not include extra headers when none are provided', async () => {
      vi.mocked(Wreck.get).mockResolvedValue({ payload: {} })
      await getRequestFromBackend({ endpointPath: '/quotes/123' })

      const callArgs = vi.mocked(Wreck.get).mock.calls[0][1]
      expect(callArgs.headers).not.toHaveProperty('Authorization')
    })

    it('should log and rethrow errors when the request fails', async () => {
      const error = new Error('Network error')
      vi.mocked(Wreck.get).mockRejectedValue(error)
      await expect(
        getRequestFromBackend({ endpointPath: '/quotes/123' })
      ).rejects.toThrow('Network error')

      expect(mockLogger.error).toHaveBeenCalledWith(
        error,
        'GET request to backend failed'
      )
    })
  })

  describe('getQuoteFromBackend', () => {
    it('should call getRequestFromBackend with the quote endpoint', async () => {
      vi.mocked(Wreck.get).mockResolvedValue({
        payload: { reference: 'NRL-123' }
      })
      await getQuoteFromBackend({ reference: 'NRL-123' })

      expect(Wreck.get).toHaveBeenCalledWith(
        `${backendUrl}/quotes/NRL-123`,
        expect.objectContaining({ json: true })
      )
    })

    it('should not include Authorization header when bearerToken is not provided', async () => {
      vi.mocked(Wreck.get).mockResolvedValue({ payload: {} })
      await getQuoteFromBackend({ reference: 'NRL-123' })

      const callArgs = vi.mocked(Wreck.get).mock.calls[0][1]
      expect(callArgs.headers).not.toHaveProperty('Authorization')
    })

    it('should include the x-api-key header when backend.apiKey is set', async () => {
      vi.mocked(Wreck.get).mockResolvedValue({ payload: {} })
      const original = config.get('backend.apiKey')
      config.set('backend.apiKey', 'secret-key')
      try {
        await getRequestFromBackend({ endpointPath: '/quotes/123' })
      } finally {
        config.set('backend.apiKey', original)
      }

      expect(Wreck.get).toHaveBeenCalledWith(`${backendUrl}/quotes/123`, {
        json: true,
        headers: { 'x-api-key': 'secret-key' }
      })
    })
  })

  describe('postRequestToBackend', () => {
    it('should call the correct URL with payload and return the response', async () => {
      const mockResponse = { payload: { id: '123', status: 'ok' } }
      vi.mocked(Wreck.post).mockResolvedValue(mockResponse)
      const result = await postRequestToBackend({
        endpointPath: '/quotes',
        payload: { foo: 'bar' }
      })

      expect(Wreck.post).toHaveBeenCalledWith(`${backendUrl}/quotes`, {
        payload: { foo: 'bar' },
        json: true,
        headers: {}
      })
      expect(result).toBe(mockResponse)
    })

    it('should not include the tracing header when no trace ID is present', async () => {
      vi.mocked(Wreck.post).mockResolvedValue({ payload: {} })
      await postRequestToBackend({
        endpointPath: '/quotes',
        payload: {}
      })

      const callArgs = vi.mocked(Wreck.post).mock.calls[0][1]
      expect(callArgs.headers).toEqual({})
    })

    it('should log and rethrow errors when the request fails', async () => {
      const error = new Error('Network error')
      vi.mocked(Wreck.post).mockRejectedValue(error)
      await expect(
        postRequestToBackend({ endpointPath: '/quotes', payload: {} })
      ).rejects.toThrow('Network error')

      expect(mockLogger.error).toHaveBeenCalledWith(
        error,
        'POST request to backend failed'
      )
    })
  })

  describe('checkCapacityInBackend', () => {
    const capacityCheck = { housingUnits: 10, originalNrlReference, edpId }

    it('should post the units, original NRL reference and EDP and return the outcome', async () => {
      vi.mocked(Wreck.post).mockResolvedValue({
        payload: { outcome: CAPACITY_OUTCOMES.notEnoughCapacity }
      })

      const outcome = await checkCapacityInBackend(capacityCheck)

      expect(Wreck.post).toHaveBeenCalledWith(`${backendUrl}/capacity/check`, {
        payload: capacityCheck,
        json: true,
        headers: {}
      })
      expect(outcome).toBe(CAPACITY_OUTCOMES.notEnoughCapacity)
    })

    it.each([
      ['an unknown outcome', { outcome: 'maybe' }],
      ['no outcome', {}]
    ])(
      'should throw a bad gateway when the backend returns %s',
      async (_, payload) => {
        vi.mocked(Wreck.post).mockResolvedValue({ payload })

        await expect(
          checkCapacityInBackend(capacityCheck)
        ).rejects.toMatchObject({
          output: { statusCode: statusCodes.badGateway }
        })
      }
    )
  })

  describe('hasInternalStaffAccessInBackend', () => {
    it.each([true, false])(
      'should post the email in the body and return hasAccess %s',
      async (hasAccess) => {
        vi.mocked(Wreck.post).mockResolvedValue({ payload: { hasAccess } })

        const result = await hasInternalStaffAccessInBackend({
          accessType: INTERNAL_STAFF_ACCESS_TYPES.commitmentCertificate,
          email: staffEmail
        })

        expect(Wreck.post).toHaveBeenCalledWith(
          `${backendUrl}/internal-staff-access/check`,
          {
            payload: {
              accessType: INTERNAL_STAFF_ACCESS_TYPES.commitmentCertificate,
              email: staffEmail
            },
            json: true,
            headers: {}
          }
        )
        expect(result).toBe(hasAccess)
      }
    )

    it('should return false when the backend rejects the email as invalid', async () => {
      vi.mocked(Wreck.post).mockRejectedValue(Boom.badRequest())

      const result = await hasInternalStaffAccessInBackend({
        accessType: INTERNAL_STAFF_ACCESS_TYPES.commitmentCertificate,
        email: staffEmail
      })

      expect(result).toBe(false)
    })

    it('should rethrow any other backend failure', async () => {
      const error = Boom.badGateway()
      vi.mocked(Wreck.post).mockRejectedValue(error)

      await expect(
        hasInternalStaffAccessInBackend({
          accessType: INTERNAL_STAFF_ACCESS_TYPES.commitmentCertificate,
          email: staffEmail
        })
      ).rejects.toBe(error)
    })
  })

  describe('patchRequestToBackend', () => {
    it('should call the correct URL with payload and return the response', async () => {
      const mockResponse = { statusCode: 204 }
      vi.mocked(Wreck.patch).mockResolvedValue(mockResponse)
      const result = await patchRequestToBackend({
        endpointPath: '/users/user-123',
        payload: { email: 'test@example.com' }
      })

      expect(Wreck.patch).toHaveBeenCalledWith(`${backendUrl}/users/user-123`, {
        payload: { email: 'test@example.com' },
        json: true,
        headers: {}
      })
      expect(result).toBe(mockResponse)
    })

    it('should log and rethrow errors when the request fails', async () => {
      const error = new Error('Network error')
      vi.mocked(Wreck.patch).mockRejectedValue(error)
      await expect(
        patchRequestToBackend({ endpointPath: '/users/user-123', payload: {} })
      ).rejects.toThrow('Network error')

      expect(mockLogger.error).toHaveBeenCalledWith(
        error,
        'PATCH request to backend failed'
      )
    })
  })

  describe('createCommitmentCertificateInBackend', () => {
    it('should send the levy calculation with the commitment and report the certificate created', async () => {
      vi.mocked(Wreck.patch).mockResolvedValue({ payload: {} })

      const outcome = await createCommitmentCertificateInBackend({
        reference: 'NRL-000001',
        levy: recalculatedLevy
      })

      expect(outcome).toBe('created')
      expect(Wreck.patch).toHaveBeenCalledWith(
        `${backendUrl}/quotes/NRL-000001/commitment-certificate`,
        expect.objectContaining({
          payload: { createCommitmentCertificate: true, levy: recalculatedLevy }
        })
      )
    })

    it('should report not enough capacity when the backend refuses the units', async () => {
      vi.mocked(Wreck.patch).mockRejectedValue(
        new Boom.Boom('Unprocessable Entity', {
          statusCode: 422,
          data: { payload: { outcome: notEnoughCapacityOutcome } }
        })
      )

      expect(
        await createCommitmentCertificateInBackend({
          reference: 'NRL-000001',
          levy: recalculatedLevy
        })
      ).toBe(notEnoughCapacityOutcome)
    })

    it('should log the quote reference and throw an internal error when the request fails', async () => {
      const error = new Error('Network error')
      vi.mocked(Wreck.patch).mockRejectedValue(error)

      await expect(
        createCommitmentCertificateInBackend({
          reference: 'NRL-000001',
          levy: recalculatedLevy
        })
      ).rejects.toThrow('Commitment certificate request to backend failed')

      expect(mockLogger.error).toHaveBeenCalledWith(
        error,
        'Commitment certificate request to backend failed for NRL-000001'
      )
    })
  })
})
