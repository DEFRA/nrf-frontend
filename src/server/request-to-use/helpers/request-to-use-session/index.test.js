import { describe, expect, it } from 'vitest'
import {
  clearAccountAnswers,
  clearLevy,
  getAddressForCurrentAccount,
  hasCompleteLevy,
  requestToUseSession,
  saveEnterAddress
} from './index.js'
import { createSessionRequest } from '../../../../test-utils/create-session-request.js'
import {
  fullQuote,
  malformedReference,
  originalHousingUnits,
  originalNrlReference
} from '../../../../test-utils/fixtures/quote.js'
import {
  levyWithoutEdp,
  recalculatedLevy
} from '../../../../test-utils/fixtures/levy.js'
import { firstOrgId } from '../../../../test-utils/fixtures/defra-id-org-claims.js'

const originalReferenceKey = 'originalNrlReference'
const originalHousingUnitsKey = 'originalHousingUnits'

const savedNrlReference = {
  nrlReference: fullQuote.reference,
  acceptLevy: 'yes'
}

const createRequest = () =>
  createSessionRequest({ session: { requestToUse: savedNrlReference } })

const loggedErrorPaths = (request) =>
  request.logger.error.mock.calls.flatMap(([error]) =>
    error.details.map((detail) => detail.path[0])
  )

describe('requestToUseSession', () => {
  it('saves the variation answer without logging a schema error', () => {
    const request = createRequest()

    const result = requestToUseSession.save(request, { variation: 'yes' })

    expect(result).toEqual({ ...savedNrlReference, variation: 'yes' })
    expect(request.logger.error).not.toHaveBeenCalled()
  })

  it('allows the levy to be saved before the accept levy answer exists', () => {
    const request = createSessionRequest({
      session: { requestToUse: { nrlReference: fullQuote.reference } }
    })
    const levy = recalculatedLevy

    const result = requestToUseSession.save(request, { levy })

    expect(result).toEqual({ nrlReference: fullQuote.reference, levy })
    expect(request.logger.error).not.toHaveBeenCalled()
  })

  it.each([
    ['calculationDate', 'not a date'],
    ['provisionalAmount', -1],
    ['inflationAdjustedAmount', -1],
    ['originalBaseAmount', -1]
  ])('logs a schema error when the levy %s is %s', (field, value) => {
    const request = createSessionRequest({
      session: { requestToUse: { nrlReference: fullQuote.reference } }
    })

    requestToUseSession.save(request, {
      levy: { ...recalculatedLevy, [field]: value }
    })

    expect(request.logger.error).toHaveBeenCalled()
  })

  it.each([
    ['a Defra ID organisation id', firstOrgId],
    ['no organisation id, for an individual', '']
  ])('saves the sign in snapshot with %s', (_name, organisationId) => {
    const request = createRequest()

    requestToUseSession.save(request, {
      signin: { actualUserType: 'individual', organisation: { organisationId } }
    })

    expect(request.logger.error).not.toHaveBeenCalled()
  })

  it('logs a schema error when the organisation id is not a Defra ID', () => {
    const request = createRequest()

    requestToUseSession.save(request, {
      signin: {
        actualUserType: 'employee',
        organisation: { organisationId: '<script>' }
      }
    })

    expect(loggedErrorPaths(request)).toEqual(['signin'])
  })

  it('allows other answers to be saved before variation has been answered', () => {
    const request = createRequest()

    const result = requestToUseSession.save(request, {
      signin: { intendedUserType: 'individual' }
    })

    expect(result).toEqual({
      ...savedNrlReference,
      signin: { intendedUserType: 'individual' }
    })
    expect(request.logger.error).not.toHaveBeenCalled()
  })

  it('logs an error when the variation answer is not a recognised option', () => {
    const request = createRequest()

    requestToUseSession.save(request, { variation: 'maybe' })

    expect(request.logger.error).toHaveBeenCalledWith(
      expect.any(Error),
      'session namespace requestToUse: invalid data on save'
    )
  })

  it('saves the original committed answer without logging a schema error', () => {
    const request = createSessionRequest({
      session: { requestToUse: savedNrlReference }
    })

    const result = requestToUseSession.save(request, {
      originalCommitted: 'no'
    })

    expect(result).toEqual({ ...savedNrlReference, originalCommitted: 'no' })
    expect(request.logger.error).not.toHaveBeenCalled()
  })

  it('logs an error when the original committed answer is not a recognised option', () => {
    const request = createSessionRequest({
      session: { requestToUse: savedNrlReference }
    })

    requestToUseSession.save(request, { originalCommitted: 'maybe' })

    expect(request.logger.error).toHaveBeenCalledWith(
      expect.any(Error),
      'session namespace requestToUse: invalid data on save'
    )
  })

  it('should not complain about the original reference when it has not been saved yet', () => {
    const request = createRequest()

    requestToUseSession.save(request, { nrlReference: fullQuote.reference })

    expect(loggedErrorPaths(request)).not.toContain(originalReferenceKey)
  })

  it('should save the original reference in upper case', () => {
    const request = createRequest()

    const saved = requestToUseSession.save(request, {
      [originalReferenceKey]: ' nrl-654321 '
    })

    expect(saved[originalReferenceKey]).toBe(originalNrlReference)
    expect(loggedErrorPaths(request)).not.toContain(originalReferenceKey)
  })

  it('should log an error when the original reference is in the wrong format', () => {
    const request = createRequest()

    requestToUseSession.save(request, {
      [originalReferenceKey]: malformedReference
    })

    expect(loggedErrorPaths(request)).toContain(originalReferenceKey)
  })

  it.each([
    { scenario: 'saved by the backend', units: originalHousingUnits },
    { scenario: '0, for a certificate with none', units: 0 }
  ])(
    'should save the original certificate housing units when they are $scenario',
    ({ units }) => {
      const request = createRequest()

      const saved = requestToUseSession.save(request, {
        [originalHousingUnitsKey]: units
      })

      expect(saved[originalHousingUnitsKey]).toBe(units)
      expect(loggedErrorPaths(request)).not.toContain(originalHousingUnitsKey)
    }
  )

  it('should log an error when the original certificate housing units are not a whole number', () => {
    const request = createRequest()

    requestToUseSession.save(request, { [originalHousingUnitsKey]: 1.5 })

    expect(loggedErrorPaths(request)).toContain(originalHousingUnitsKey)
  })

  describe('address', () => {
    it.each([
      ['no schema error for the longest postcode', 'ABCD 123', false],
      ['a schema error for a longer postcode', 'ABCDEFGH12', true],
      ['a schema error for a postcode with letters only', 'DDDD', true]
    ])('logs %s', (_, postcode, expected) => {
      const request = createSessionRequest({
        session: {
          requestToUse: { ...savedNrlReference, address: { postcode } }
        }
      })

      requestToUseSession.save(request, { variation: 'yes' })

      expect(loggedErrorPaths(request).includes('address')).toBe(expected)
    })

    it('still saves the other answers when the saved postcode is rejected', () => {
      const request = createSessionRequest({
        session: {
          requestToUse: { ...savedNrlReference, address: { postcode: 'DDDD' } }
        }
      })

      const saved = requestToUseSession.save(request, { variation: 'yes' })

      expect(saved.variation).toBe('yes')
      expect(loggedErrorPaths(request)).toContain('address')
    })
  })

  describe('clearAccountAnswers', () => {
    it('clears the address and sign in answers but keeps the intended user type and other answers', () => {
      const request = createSessionRequest({
        session: {
          requestToUse: {
            ...savedNrlReference,
            address: { addressLine1: '1 Road', townOrCity: 'Leeds' },
            signin: {
              intendedUserType: 'organisation',
              actualUserType: 'employee',
              organisation: { organisationName: 'Org', organisationId: '1' }
            }
          }
        }
      })

      clearAccountAnswers(request)

      expect(requestToUseSession.get(request)).toEqual({
        ...savedNrlReference,
        signin: { intendedUserType: 'organisation' }
      })
    })

    it('does nothing when there is no request to use session', () => {
      const request = createSessionRequest({ session: {} })

      clearAccountAnswers(request)

      expect(requestToUseSession.get(request)).toBeNull()
    })
  })

  describe('clearLevy', () => {
    it('clears the levy and the accepted levy but keeps the other answers', () => {
      const request = createSessionRequest({
        session: {
          requestToUse: {
            ...savedNrlReference,
            levy: recalculatedLevy,
            variation: 'no'
          }
        }
      })

      clearLevy({ request })

      expect(requestToUseSession.get(request)).toEqual({
        nrlReference: fullQuote.reference,
        variation: 'no'
      })
      expect(request.logger.error).not.toHaveBeenCalled()
    })

    it.each([
      {
        previous: 'no flag',
        reassessImpact: undefined,
        changedAnswer: 'housingUnits',
        expected: false
      },
      {
        previous: 'no flag',
        reassessImpact: undefined,
        changedAnswer: 'boundaryGeojson',
        expected: true
      },
      {
        previous: 'a units change',
        reassessImpact: { boundaryChanged: false },
        changedAnswer: 'housingUnits',
        expected: false
      },
      {
        previous: 'a units change',
        reassessImpact: { boundaryChanged: false },
        changedAnswer: 'boundaryGeojson',
        expected: true
      },
      {
        previous: 'a boundary change',
        reassessImpact: { boundaryChanged: true },
        changedAnswer: 'housingUnits',
        expected: true
      }
    ])(
      'after $previous, records boundaryChanged $expected when the $changedAnswer answer changes',
      ({ reassessImpact, changedAnswer, expected }) => {
        const request = createSessionRequest({
          session: {
            requestToUse: {
              ...savedNrlReference,
              levy: recalculatedLevy,
              reassessImpact
            }
          }
        })

        clearLevy({ request, changedAnswer })

        expect(requestToUseSession.get(request)).toEqual({
          nrlReference: fullQuote.reference,
          reassessImpact: { boundaryChanged: expected }
        })
      }
    )

    it.each([
      { changedAnswer: 'housingUnits', expected: true },
      { changedAnswer: 'boundaryGeojson', expected: undefined }
    ])(
      'leaves whether the original boundary matched as $expected when the $changedAnswer answer changes',
      ({ changedAnswer, expected }) => {
        const request = createSessionRequest({
          session: {
            requestToUse: {
              ...savedNrlReference,
              originalBoundaryMatched: true
            }
          }
        })

        clearLevy({ request, changedAnswer })

        expect(requestToUseSession.get(request).originalBoundaryMatched).toBe(
          expected
        )
      }
    )
  })

  describe('hasCompleteLevy', () => {
    it.each([
      {
        scenario: 'a levy priced with its EDP',
        levy: recalculatedLevy,
        expected: true
      },
      {
        scenario: 'a levy priced without its EDP',
        levy: levyWithoutEdp,
        expected: false
      },
      { scenario: 'no levy', levy: undefined, expected: false }
    ])('is $expected for $scenario', ({ levy, expected }) => {
      expect(hasCompleteLevy({ ...savedNrlReference, levy })).toBe(expected)
    })

    it('is false when there is no request to use session', () => {
      expect(hasCompleteLevy(null)).toBe(false)
    })
  })

  describe('address for the signed in relationship', () => {
    const address = { addressLine1: '1 Road', townOrCity: 'Leeds' }
    const addressPayload = { ...address, postcode: 'LS1 1AA' }

    const createSignedInRequest = ({ currentRelationshipId, requestToUse }) =>
      createSessionRequest({
        session: { requestToUse },
        auth: { credentials: { profile: { currentRelationshipId } } }
      })

    it('stamps the saved address with the signed in relationship', () => {
      const request = createSignedInRequest({ currentRelationshipId: 'rel-1' })

      saveEnterAddress(request, addressPayload)

      expect(requestToUseSession.get(request).signin.relationshipId).toBe(
        'rel-1'
      )
    })

    it('replaces the stamp from an earlier relationship when the address is saved again', () => {
      const request = createSignedInRequest({
        currentRelationshipId: 'rel-2',
        requestToUse: { signin: { relationshipId: 'rel-1' } }
      })

      saveEnterAddress(request, addressPayload)

      expect(requestToUseSession.get(request).signin.relationshipId).toBe(
        'rel-2'
      )
    })

    it('leaves no stamp when the user has no relationship', () => {
      const request = createSignedInRequest({
        requestToUse: { signin: { relationshipId: 'rel-1' } }
      })

      saveEnterAddress(request, addressPayload)

      expect(requestToUseSession.get(request).signin).not.toHaveProperty(
        'relationshipId'
      )
    })

    it('returns the address when it was entered under the signed in relationship', () => {
      const request = createSignedInRequest({
        currentRelationshipId: 'rel-1',
        requestToUse: { address, signin: { relationshipId: 'rel-1' } }
      })

      expect(getAddressForCurrentAccount(request)).toEqual(address)
    })

    it('returns the address for a user with no relationship when none was stamped', () => {
      const request = createSignedInRequest({ requestToUse: { address } })

      expect(getAddressForCurrentAccount(request)).toEqual(address)
    })

    it.each([
      ['a different relationship', 'rel-2', { relationshipId: 'rel-1' }],
      ['no stamp', 'rel-1', {}],
      ['no relationship now', undefined, { relationshipId: 'rel-1' }]
    ])(
      'ignores the address entered under %s',
      (_, currentRelationshipId, signin) => {
        const request = createSignedInRequest({
          currentRelationshipId,
          requestToUse: { address, signin }
        })

        expect(getAddressForCurrentAccount(request)).toBeUndefined()
      }
    )
  })
})
