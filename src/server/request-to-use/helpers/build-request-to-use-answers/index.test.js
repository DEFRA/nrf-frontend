import { commitmentCertificateSchema } from '@defra/nrf-library'
import { buildRequestToUseAnswers } from './index.js'
import {
  checkYourAnswersSessions,
  committedAmendmentAnswers
} from '../../../../test-utils/fixtures/check-your-answers-sessions.js'
import {
  agentOrganisationName,
  developerFullName,
  reviewDetailsAddress
} from '../../../../test-utils/fixtures/review-details-personas.js'
import {
  firstOrgId,
  firstOrgName
} from '../../../../test-utils/fixtures/defra-id-org-claims.js'
import { recalculatedLevy } from '../../../../test-utils/fixtures/levy.js'
import { boundaryGeojsonWithEdp } from '../../../../test-utils/fixtures/boundary-geojson.js'
import { mockUser } from '../../../../test-utils/fixtures/mock-user.js'
import {
  certificateTemplateVersion,
  originalNrlReference
} from '../../../../test-utils/fixtures/quote.js'

const profile = {
  id: mockUser.sub,
  email: mockUser.email,
  firstName: mockUser.firstName,
  lastName: mockUser.lastName,
  name: mockUser.name
}
const quote = { planningType: 'outline-planning-permission' }

const build = ({ requestToUse, profileOverrides = {} }) =>
  buildRequestToUseAnswers({
    requestToUse,
    address: requestToUse.address,
    quote,
    profile: { ...profile, ...profileOverrides }
  })

// The payload check your answers sends to the backend with these answers
const toPayload = (answers) => ({
  createCommitmentCertificate: true,
  levy: recalculatedLevy,
  templateVersion: certificateTemplateVersion,
  ...answers
})

describe('buildRequestToUseAnswers', () => {
  it.each(['agent', 'employee', 'individual'])(
    'builds answers the backend accepts for an %s',
    (persona) => {
      const answers = build({ requestToUse: checkYourAnswersSessions[persona] })

      expect(
        commitmentCertificateSchema.validate(toPayload(answers)).error
      ).toBeUndefined()
    }
  )

  it('builds answers the backend accepts when the Defra ID account has no names', () => {
    const answers = build({
      requestToUse: checkYourAnswersSessions.agent,
      profileOverrides: { firstName: undefined, lastName: undefined }
    })

    expect(
      commitmentCertificateSchema.validate(toPayload(answers)).error
    ).toBeUndefined()
  })

  it('builds the answers of an employee, with their organisation and Defra ID name', () => {
    expect(build({ requestToUse: checkYourAnswersSessions.employee })).toEqual({
      user: {
        defraId: mockUser.sub,
        email: mockUser.email,
        firstName: mockUser.firstName,
        lastName: mockUser.lastName
      },
      organisation: {
        defraId: firstOrgId,
        name: firstOrgName,
        relationshipType: 'employee'
      },
      developerFullName: mockUser.name,
      address: reviewDetailsAddress,
      amendment: { isAmendment: false },
      quote: { planningType: 'outline-planning-permission' }
    })
  })

  it('uses the name an agent typed and the organisation they act for', () => {
    const answers = build({ requestToUse: checkYourAnswersSessions.agent })

    expect(answers).toMatchObject({
      organisation: {
        defraId: firstOrgId,
        name: agentOrganisationName,
        relationshipType: 'agent'
      },
      developerFullName
    })
  })

  it.each([
    ['has no organisation', undefined],
    ['has an organisation without an id', { organisationName: firstOrgName }]
  ])('sends no organisation when the snapshot %s', (_name, organisation) => {
    const { employee } = checkYourAnswersSessions
    const answers = build({
      requestToUse: {
        ...employee,
        signin: { ...employee.signin, organisation }
      }
    })

    expect(answers).not.toHaveProperty('organisation')
  })

  it('sends no organisation for an individual', () => {
    const answers = build({ requestToUse: checkYourAnswersSessions.individual })

    expect(answers).not.toHaveProperty('organisation')
    expect(answers.developerFullName).toBe(mockUser.name)
  })

  it('joins the first and last name when the Defra ID account has no display name', () => {
    const answers = build({
      requestToUse: checkYourAnswersSessions.individual,
      profileOverrides: { name: undefined, firstName: 'Sam', lastName: 'Jones' }
    })

    expect(answers.developerFullName).toBe('Sam Jones')
  })

  it('sends empty names when the Defra ID account has none', () => {
    const answers = build({
      requestToUse: checkYourAnswersSessions.agent,
      profileOverrides: { firstName: undefined, lastName: undefined }
    })

    expect(answers.user).toMatchObject({ firstName: '', lastName: '' })
  })

  it.each([
    {
      scenario: 'an amendment to a permission committed to the levy',
      answers: committedAmendmentAnswers,
      amendment: {
        isAmendment: true,
        isOriginalNrl: true,
        originalNrlReference
      }
    },
    {
      scenario: 'an amendment to a permission not committed to the levy',
      answers: {
        variation: 'yes',
        originalCommitted: 'no',
        originalNrlReference
      },
      amendment: { isAmendment: true, isOriginalNrl: false }
    },
    {
      scenario: 'not an amendment, with answers left from before it changed',
      answers: { ...committedAmendmentAnswers, variation: 'no' },
      amendment: { isAmendment: false }
    }
  ])('sends only the amendment answers that apply for $scenario', (params) => {
    const requestToUse = {
      ...checkYourAnswersSessions.employee,
      ...params.answers
    }

    const answers = build({ requestToUse })

    expect(answers.amendment).toEqual(params.amendment)
    expect(
      commitmentCertificateSchema.validate(toPayload(answers)).error
    ).toBeUndefined()
  })

  describe('impact re-assessment', () => {
    const { individual } = checkYourAnswersSessions
    const uploadedFilename = 'new-site-boundary.geojson'

    /**
     * Builds an individual's answers with the given re-assessment flag and
     * quote answers.
     * @param {object} params
     * @param {import('../../../common/types/session.js').ReassessImpactFlag} [params.reassessImpact] - the request to use session's flag
     * @param {Partial<import('../../../common/types/session.js').QuoteSessionData>} [params.quoteAnswers] - quote answers added to the planning type
     * @returns {import('./index.js').RequestToUseAnswers}
     */
    const buildWith = ({ reassessImpact, quoteAnswers = {} }) =>
      buildRequestToUseAnswers({
        requestToUse: { ...individual, reassessImpact },
        address: individual.address,
        quote: { ...quote, ...quoteAnswers },
        profile
      })

    it('requests no re-assessment when the units and boundary are unchanged', () => {
      expect(buildWith({})).not.toHaveProperty('reassessImpact')
    })

    it('requests a re-assessment without a boundary when only the units changed', () => {
      const answers = buildWith({ reassessImpact: { boundaryChanged: false } })

      expect(answers.reassessImpact).toEqual({})
      expect(
        commitmentCertificateSchema.validate(toPayload(answers)).error
      ).toBeUndefined()
    })

    // The boundary type answer is saved before the new boundary, so an
    // abandoned change leaves it out of step with the saved boundary
    it.each(['upload', 'draw'])(
      'sends a new uploaded boundary with its file name, in a shape the backend accepts, when the saved boundary type is %s',
      (boundaryEntryType) => {
        const answers = buildWith({
          reassessImpact: { boundaryChanged: true },
          quoteAnswers: {
            boundaryEntryType,
            boundaryFilename: uploadedFilename,
            boundaryGeojson: {
              ...boundaryGeojsonWithEdp,
              boundaryFilename: uploadedFilename
            }
          }
        })

        expect(answers.reassessImpact.boundary).toEqual({
          boundaryEntryType: 'upload',
          boundaryFilename: uploadedFilename,
          boundaryGeojson: boundaryGeojsonWithEdp
        })
        expect(
          commitmentCertificateSchema.validate(toPayload(answers)).error
        ).toBeUndefined()
      }
    )

    it.each(['draw', 'upload'])(
      'sends a new drawn boundary without a file name, in a shape the backend accepts, when the saved boundary type is %s',
      (boundaryEntryType) => {
        const answers = buildWith({
          reassessImpact: { boundaryChanged: true },
          quoteAnswers: {
            boundaryEntryType,
            boundaryFilename: null,
            boundaryGeojson: boundaryGeojsonWithEdp
          }
        })

        expect(answers.reassessImpact.boundary).toEqual({
          boundaryEntryType: 'draw',
          boundaryGeojson: boundaryGeojsonWithEdp
        })
        expect(
          commitmentCertificateSchema.validate(toPayload(answers)).error
        ).toBeUndefined()
      }
    )
  })
})
