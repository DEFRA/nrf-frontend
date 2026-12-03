import { buildRequestToUseAnswers } from './index.js'
import {
  checkYourAnswersSessions,
  committedAmendmentAnswers
} from '../../../../test-utils/fixtures/check-your-answers-sessions.js'
import {
  developerFullName,
  reviewDetailsAddress
} from '../../../../test-utils/fixtures/review-details-personas.js'
import { mockUser } from '../../../../test-utils/fixtures/mock-user.js'
import { originalNrlReference } from '../../../../test-utils/fixtures/quote.js'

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

describe('buildRequestToUseAnswers', () => {
  it('builds the answers of an employee, with their Defra ID name', () => {
    expect(build({ requestToUse: checkYourAnswersSessions.employee })).toEqual({
      developerFullName: 'Test User',
      address: reviewDetailsAddress,
      amendment: { isAmendment: false },
      quote: { planningType: 'outline-planning-permission' }
    })
  })

  it('uses the name an agent typed', () => {
    const answers = build({ requestToUse: checkYourAnswersSessions.agent })

    expect(answers.developerFullName).toBe(developerFullName)
  })

  it('uses the Defra ID name of an individual', () => {
    const answers = build({ requestToUse: checkYourAnswersSessions.individual })

    expect(answers.developerFullName).toBe('Test User')
  })

  it('joins the first and last name when the Defra ID account has no display name', () => {
    const answers = build({
      requestToUse: checkYourAnswersSessions.individual,
      profileOverrides: { name: undefined, firstName: 'Sam', lastName: 'Jones' }
    })

    expect(answers.developerFullName).toBe('Sam Jones')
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

    expect(build({ requestToUse }).amendment).toEqual(params.amendment)
  })
})
