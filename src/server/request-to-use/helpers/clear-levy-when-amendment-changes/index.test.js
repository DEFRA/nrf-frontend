import { describe, expect, it, vi } from 'vitest'
import { createMockRedirectToolkit } from '../../../../test-utils/create-mock-redirect-toolkit.js'
import { createSessionRequest } from '../../../../test-utils/create-session-request.js'
import {
  acceptedRequest,
  committedAmendmentAnswers
} from '../../../../test-utils/fixtures/check-your-answers-sessions.js'
import { saveVariation } from '../../variation/save-to-session.js'
import { saveOriginalCommitted } from '../../original-committed/save-to-session.js'
import {
  requestToUseSession,
  saveOriginalReference
} from '../request-to-use-session/index.js'
import { clearLevyWhenAmendmentChanges } from './index.js'

const committedAmendment = { ...acceptedRequest, ...committedAmendmentAnswers }

const createRequest = (requestToUse = committedAmendment) =>
  createSessionRequest({ session: { requestToUse } })

describe('clearLevyWhenAmendmentChanges', () => {
  it.each([
    {
      scenario: 'the amendment answer changes to no',
      save: (request) => saveVariation(request, { variation: 'no' })
    },
    {
      scenario: 'the original permission answer changes',
      save: (request) =>
        saveOriginalCommitted(request, { originalCommitted: 'no' })
    },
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
    ({ requestToUse, save }) => {
      const request = createRequest(requestToUse)

      clearLevyWhenAmendmentChanges(save)(request)

      expect(requestToUseSession.get(request)).toMatchObject({
        levy: undefined,
        acceptLevy: undefined
      })
    }
  )

  it.each([
    {
      scenario: 'the amendment answer is saved unchanged',
      save: (request) => saveVariation(request, { variation: 'yes' })
    },
    {
      scenario: 'the same matching original NRL reference is saved again',
      save: (request) =>
        saveOriginalReference(request, {
          originalReference: committedAmendmentAnswers.originalNrlReference,
          boundaryMatched: true
        })
    }
  ])('should keep the levy when $scenario', ({ save }) => {
    const request = createRequest()

    clearLevyWhenAmendmentChanges(save)(request)

    expect(requestToUseSession.get(request)).toEqual(committedAmendment)
  })

  // Without a matched original NRL reference every unit is checked either way
  it.each([
    {
      scenario: 'the amendment answer changes to yes',
      requestToUse: acceptedRequest,
      save: (request) => saveVariation(request, { variation: 'yes' })
    },
    {
      scenario:
        'an amendment of an uncommitted original changes to not an amendment',
      requestToUse: {
        ...acceptedRequest,
        variation: 'yes',
        originalCommitted: 'no'
      },
      save: (request) => saveVariation(request, { variation: 'no' })
    }
  ])('should keep the levy when $scenario', ({ requestToUse, save }) => {
    const request = createRequest(requestToUse)

    clearLevyWhenAmendmentChanges(save)(request)

    expect(requestToUseSession.get(request)).toMatchObject({
      levy: acceptedRequest.levy,
      acceptLevy: 'yes'
    })
  })

  it('should pass the arguments to the save and return its result', () => {
    const request = createRequest()
    const h = createMockRedirectToolkit()
    const save = vi.fn().mockReturnValue('response')

    const result = clearLevyWhenAmendmentChanges(save)(request, h)

    expect(save).toHaveBeenCalledWith(request, h)
    expect(result).toBe('response')
  })
})
