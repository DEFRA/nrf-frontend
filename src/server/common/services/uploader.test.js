import { describe, it, expect, vi } from 'vitest'
import { HttpResponse } from 'msw'
import { getUploadStatus, initiateUpload } from './uploader.js'
import { config } from '../../../config/config.js'
import { serviceApiKey } from '../../../test-utils/fixtures/service-api-key.js'
import { uploadId } from '../../../test-utils/fixtures/upload-id.js'
import {
  captureRequests,
  unreachable,
  unreachableMessage
} from '../../../test-utils/msw-capture.js'
import { setConfig } from '../../../test-utils/set-config.js'
import { setupMswServer } from '../../../test-utils/setup-msw-server.js'

const mswServer = setupMswServer()

const backendUrl = config.get('backend').apiUrl
const cdpUploaderUrl = 'http://localhost:7337'
const redirect = '/quote/checking-file'
const uploadUrl = `/upload-and-scan/${uploadId}`

const mockLogger = vi.hoisted(() => ({
  error: vi.fn(),
  info: vi.fn(),
  warn: vi.fn()
}))

vi.mock('../helpers/logging/logger.js', () => ({
  createLogger: () => mockLogger
}))

const unavailable = () =>
  HttpResponse.json({ message: 'upstream timeout' }, { status: 503 })

describe('uploader service', () => {
  describe('initiateUpload', () => {
    const initiateUrl = `${backendUrl}/upload/initiate`
    const stubInitiate = (
      respond = () => HttpResponse.json({ uploadId, uploadUrl })
    ) =>
      captureRequests({ mswServer, method: 'post', url: initiateUrl, respond })

    it('should return uploadId and uploadUrl on successful response', async () => {
      const requests = stubInitiate()

      const result = await initiateUpload({ redirect })

      expect(requests).toHaveLength(1)
      expect(requests[0].body).toEqual({ redirect })
      expect(requests[0].headers.get('content-type')).toBe('application/json')
      expect(result).toEqual({ uploadId, uploadUrl })
    })

    it('should include the x-api-key header when backend.apiKey is set', async () => {
      setConfig({ 'backend.apiKey': serviceApiKey })
      const requests = stubInitiate()

      await initiateUpload({ redirect })

      expect(requests[0].headers.get('x-api-key')).toBe(serviceApiKey)
    })

    it('should prepend cdpUploader.url when set (local dev)', async () => {
      setConfig({ 'cdpUploader.url': cdpUploaderUrl })
      stubInitiate()

      expect(await initiateUpload({ redirect })).toEqual({
        uploadId,
        uploadUrl: `${cdpUploaderUrl}${uploadUrl}`
      })
    })

    it('should not prepend when uploadUrl is already absolute', async () => {
      const absoluteUrl = `http://cdp-uploader.test.cdp-int.defra.cloud${uploadUrl}`
      setConfig({ 'cdpUploader.url': cdpUploaderUrl })
      stubInitiate(() =>
        HttpResponse.json({ uploadId, uploadUrl: absoluteUrl })
      )

      expect(await initiateUpload({ redirect })).toEqual({
        uploadId,
        uploadUrl: absoluteUrl
      })
    })

    it('should return error and log the reason when the backend cannot be reached', async () => {
      stubInitiate(unreachable)

      expect(await initiateUpload({ redirect })).toEqual({
        error: 'Unable to initiate upload'
      })
      expect(mockLogger.error).toHaveBeenCalledWith(
        expect.any(Error),
        expect.stringContaining(`message: ${unreachableMessage}`)
      )
    })

    it('should log error details for HTTP errors', async () => {
      stubInitiate(unavailable)

      await initiateUpload({ redirect })

      const [, message] = mockLogger.error.mock.calls[0]
      expect(message).toContain('statusCode: 503')
      expect(message).toContain('upstream timeout')
      expect(message).toContain(`url: ${initiateUrl}`)
    })
  })

  describe('getUploadStatus', () => {
    const stubStatus = (
      respond = () => HttpResponse.json({ uploadStatus: 'pending' })
    ) =>
      captureRequests({
        mswServer,
        method: 'get',
        url: `${backendUrl}/upload/${uploadId}/status`,
        respond
      })

    it('should return upload status on successful response', async () => {
      stubStatus()

      expect(await getUploadStatus(uploadId)).toEqual({
        uploadStatus: 'pending'
      })
    })

    it('should include the x-api-key header when backend.apiKey is set', async () => {
      setConfig({ 'backend.apiKey': serviceApiKey })
      const requests = stubStatus()

      await getUploadStatus(uploadId)

      expect(requests[0].headers.get('x-api-key')).toBe(serviceApiKey)
    })

    it('should return error status and log the reason when the backend cannot be reached', async () => {
      stubStatus(unreachable)

      expect(await getUploadStatus(uploadId)).toEqual({
        uploadStatus: 'error',
        error: 'Unable to check upload status'
      })
      expect(mockLogger.error).toHaveBeenCalledWith(
        expect.any(Error),
        expect.stringContaining(`message: ${unreachableMessage}`)
      )
    })

    it('should log error details for HTTP errors', async () => {
      stubStatus(unavailable)

      await getUploadStatus(uploadId)

      const [, message] = mockLogger.error.mock.calls[0]
      expect(message).toContain('statusCode: 503')
      expect(message).toContain(`uploadId: ${uploadId}`)
    })

    it('should forward the error message when the backend returns a 200 with an embedded error', async () => {
      const failedStatus = {
        uploadStatus: 'error',
        error: 'Unable to check upload status'
      }
      stubStatus(() => HttpResponse.json(failedStatus))

      expect(await getUploadStatus(uploadId)).toEqual(failedStatus)
    })

    it('should return unknown status when uploadStatus is missing from response', async () => {
      stubStatus(() => HttpResponse.json({}))

      expect(await getUploadStatus(uploadId)).toEqual({
        uploadStatus: 'unknown'
      })
    })
  })
})
