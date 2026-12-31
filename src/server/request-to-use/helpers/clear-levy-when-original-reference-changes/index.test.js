import { describe, expect, it, vi } from 'vitest'
import { createMockRedirectToolkit } from '../../../../test-utils/create-mock-redirect-toolkit.js'
import { createSessionRequest } from '../../../../test-utils/create-session-request.js'
import {
  acceptedRequest,
  committedAmendmentAnswers
} from '../../../../test-utils/fixtures/check-your-answers-sessions.js'
import {
  requestToUseSession,
  saveOriginalReference
} from '../request-to-use-session/index.js'
import { clearLevyWhenOriginalReferenceChanges } from './index.js'

const committedAmendment = { ...acceptedRequest, ...committedAmendmentAnswers }

const createRequest = () =>
  createSessionRequest({ session: { requestToUse: committedAmendment } })

describe('clearLevyWhenOriginalReferenceChanges', () => {
  it.each([
    {
      scenario: 'the original NRL reference changes',
      save: (request) =>
        saveOriginalReference(request, {
          originalReference: 'NRL-111111',
          boundaryMatched: true
        })
    },
    {
      scenario: 'the original boundary no longer matches',
      save: (request) =>
        saveOriginalReference(request, {
          originalReference: committedAmendmentAnswers.originalNrlReference,
          boundaryMatched: false
        })
    }
  ])(
    'should clear the levy and the accepted levy when $scenario',
    ({ save }) => {
      const request = createRequest()

      clearLevyWhenOriginalReferenceChanges(save)(request)

      const saved = requestToUseSession.get(request)
      expect(saved).not.toHaveProperty('levy')
      expect(saved).not.toHaveProperty('acceptLevy')
    }
  )

  it('should keep the levy when the same matching original NRL reference is saved again', () => {
    const request = createRequest()
    const save = () =>
      saveOriginalReference(request, {
        originalReference: committedAmendmentAnswers.originalNrlReference,
        boundaryMatched: true
      })

    clearLevyWhenOriginalReferenceChanges(save)(request)

    expect(requestToUseSession.get(request)).toEqual(committedAmendment)
  })

  it('should pass the arguments to the save and return its result', () => {
    const request = createRequest()
    const h = createMockRedirectToolkit()
    const save = vi.fn().mockReturnValue('response')

    const result = clearLevyWhenOriginalReferenceChanges(save)(request, h)

    expect(save).toHaveBeenCalledWith(request, h)
    expect(result).toBe('response')
  })
})
