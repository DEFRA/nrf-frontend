import { describe, expect, it } from 'vitest'
import getViewModel from './get-view-model.js'
import { findSummaryListRow } from '../../../test-utils/find-summary-list-row.js'
import { boundaryGeojson } from '../../../test-utils/fixtures/boundary-geojson.js'
import {
  housingUnitsInThousands,
  housingUnitsInThousandsText,
  originalNrlReference
} from '../../../test-utils/fixtures/quote.js'
import { requestToUseCheckYourAnswersTitle } from '../../../test-utils/fixtures/page-titles.js'
import {
  currentRelationshipId,
  firstOrgName
} from '../../../test-utils/fixtures/defra-id-org-claims.js'
import {
  accountFullName,
  agentOrganisationName,
  developerFullName,
  reviewDetailsAddress,
  reviewDetailsSessions
} from '../../../test-utils/fixtures/review-details-personas.js'
import {
  defraIdAccountEmail,
  mockUser
} from '../../../test-utils/fixtures/mock-user.js'

// Declared as literals rather than imports: a wrong change to a route must
// fail these tests (tests.md, constants vs literals).
const changeAcceptLevyPath = '/request-to-use/change/accept-levy'
const changeEnterAddressPath = '/request-to-use/change/enter-address'
const changeVariationPath = '/request-to-use/change/variation'
const changeOriginalCommittedPath = '/request-to-use/change/original-committed'
const changeOriginalReferencePath = '/request-to-use/change/original-reference'
const readThisPath = '/request-to-use/read-this'
const reviewQuoteDetailsPath = '/request-to-use/review-quote-details'
const changeDeleteQuotePath = '/request-to-use/change/delete-quote-details'

// Row keys are the user-visible summary list contract; consts keep each
// literal to one occurrence (SonarQube S1192).
const rowKeys = {
  acceptLevyAmount: 'Accept levy amount',
  requestingToUseAs: 'Requesting to use the levy as',
  fullName: 'Full name',
  developerBusinessName: 'Developer business name',
  address: 'Address',
  planningPermissionType: 'Planning permission type',
  housing: 'Housing',
  housingUnits: 'Number of housing units',
  redLineBoundary: 'Red line boundary',
  emailAddress: 'Email address',
  variation: 'Amendment to an existing planning permission',
  originalCommitted: 'Original planning permission committed to the levy',
  originalReference: 'Original NRL reference'
}

const findDevelopmentDetailsRow = (view, key) =>
  view.developmentDetailsRows.find((row) => row.key.text === key)

const quote = {
  planningType: 'full-planning-permission',
  isHousing: 'yes',
  housingUnits: 42,
  boundaryGeojson,
  email: 'test@example.com'
}

// The quote was created with the mock user's email address, so a signed-in
// user with another one is the only way to tell the two rows apart
const signedInUser = {
  displayName: accountFullName,
  email: mockUser.email,
  currentRelationshipId
}

const dataFor = (session) => ({
  session: { quote, requestToUse: session },
  signedInUser
})

const agentData = dataFor({
  ...reviewDetailsSessions.agent,
  acceptLevy: 'yes'
})

const employeeData = dataFor({
  ...reviewDetailsSessions.employee,
  acceptLevy: 'yes'
})

const individualData = dataFor({
  ...reviewDetailsSessions.individual,
  acceptLevy: 'yes'
})

describe('Check your answers view model', () => {
  describe('planning amendment rows', () => {
    const viewFor = (planning) =>
      getViewModel(dataFor({ ...reviewDetailsSessions.agent, ...planning }))

    it('shows only the amendment row when the development is not an amendment', () => {
      const view = viewFor({
        variation: 'no',
        originalCommitted: 'yes',
        originalNrlReference
      })

      expect(findSummaryListRow(view, rowKeys.variation).value.text).toBe('No')
      expect(
        findSummaryListRow(view, rowKeys.variation).actions.items[0].href
      ).toBe(changeVariationPath)
      expect(
        findSummaryListRow(view, rowKeys.originalCommitted)
      ).toBeUndefined()
      expect(
        findSummaryListRow(view, rowKeys.originalReference)
      ).toBeUndefined()
    })

    it('shows all three rows with change links for an amendment to a committed permission', () => {
      const view = viewFor({
        variation: 'yes',
        originalCommitted: 'yes',
        originalNrlReference
      })

      expect(findSummaryListRow(view, rowKeys.variation).value.text).toBe('Yes')
      expect(
        findSummaryListRow(view, rowKeys.originalCommitted).value.text
      ).toBe('Yes')
      expect(
        findSummaryListRow(view, rowKeys.originalCommitted).actions.items[0]
          .href
      ).toBe(changeOriginalCommittedPath)
      expect(
        findSummaryListRow(view, rowKeys.originalReference).value.text
      ).toBe(originalNrlReference)
      expect(
        findSummaryListRow(view, rowKeys.originalReference).actions.items[0]
          .href
      ).toBe(changeOriginalReferencePath)
    })

    it('shows Not applicable for the reference when the original permission was not committed', () => {
      const view = viewFor({
        variation: 'yes',
        originalCommitted: 'no',
        originalNrlReference
      })

      expect(
        findSummaryListRow(view, rowKeys.originalCommitted).value.text
      ).toBe('No')
      expect(
        findSummaryListRow(view, rowKeys.originalReference).value.text
      ).toBe('Not applicable')
      expect(
        findSummaryListRow(view, rowKeys.originalReference).actions
      ).toBeUndefined()
    })

    it('keeps the original permission row and its change link when it is unanswered', () => {
      const view = viewFor({ variation: 'yes' })
      const row = findSummaryListRow(view, rowKeys.originalCommitted)

      expect(row.value.text).toBe('')
      expect(row.actions.items[0].href).toBe(changeOriginalCommittedPath)
      expect(
        findSummaryListRow(view, rowKeys.originalReference).actions
      ).toBeUndefined()
    })

    it('keeps the reference row and its change link when the reference is unanswered', () => {
      const view = viewFor({ variation: 'yes', originalCommitted: 'yes' })
      const row = findSummaryListRow(view, rowKeys.originalReference)

      expect(row.value.text).toBe('')
      expect(row.actions.items[0].href).toBe(changeOriginalReferencePath)
    })

    it('omits all three rows when the amendment question is unanswered', () => {
      const view = viewFor({})

      expect(findSummaryListRow(view, rowKeys.variation)).toBeUndefined()
      expect(
        findSummaryListRow(view, rowKeys.originalCommitted)
      ).toBeUndefined()
      expect(
        findSummaryListRow(view, rowKeys.originalReference)
      ).toBeUndefined()
    })
  })

  it('returns the page heading, title and back link to the read this page', () => {
    const view = getViewModel(agentData)

    expect(view.pageHeading).toBe('Check your answers')
    expect(view.pageTitle).toBe(requestToUseCheckYourAnswersTitle)
    expect(view.backLinkPath).toBe(readThisPath)
    expect(view.sectionHeading).toBe(
      'Requesting to use the nature restoration levy'
    )
  })

  it.each([
    [
      'an agent',
      agentData,
      'A client you act for as an agent or third party',
      developerFullName,
      agentOrganisationName
    ],
    [
      'an employee',
      employeeData,
      'The business or organisation you work for',
      accountFullName,
      firstOrgName
    ],
    [
      'an individual',
      individualData,
      'Yourself, as an individual',
      accountFullName,
      null
    ]
  ])(
    'builds the summary rows for %s',
    (_scenario, data, userType, fullName, businessName) => {
      const view = getViewModel(data)

      expect(
        findSummaryListRow(view, rowKeys.acceptLevyAmount).value.text
      ).toBe('Yes, accept this amount')

      const userTypeRow = findSummaryListRow(view, rowKeys.requestingToUseAs)
      expect(userTypeRow.value.text).toBe(userType)
      expect(userTypeRow.actions).toBeUndefined()

      expect(findSummaryListRow(view, rowKeys.fullName).value.text).toBe(
        fullName
      )

      if (businessName) {
        const businessNameRow = findSummaryListRow(
          view,
          rowKeys.developerBusinessName
        )
        expect(businessNameRow.value.text).toBe(businessName)
        expect(businessNameRow.actions).toBeUndefined()
      } else {
        expect(
          findSummaryListRow(view, rowKeys.developerBusinessName)
        ).toBeUndefined()
      }

      expect(findSummaryListRow(view, rowKeys.address).value.html).toContain(
        reviewDetailsAddress.addressLine1
      )
      expect(findSummaryListRow(view, rowKeys.address).value.html).toContain(
        `<br>${reviewDetailsAddress.postcode}`
      )
    }
  )

  it('drops the saved address when it was entered under a different relationship', () => {
    const view = getViewModel({
      session: {
        quote,
        requestToUse: {
          ...reviewDetailsSessions.agent,
          signin: {
            ...reviewDetailsSessions.agent.signin,
            relationshipId: 'another-relationship'
          }
        }
      },
      signedInUser
    })

    expect(findSummaryListRow(view, rowKeys.address).value.html).toBe('')
  })

  it('links each changeable answer to the page that changes it', () => {
    const view = getViewModel(agentData)

    expect(
      findSummaryListRow(view, rowKeys.acceptLevyAmount).actions.items
    ).toEqual([
      {
        href: changeAcceptLevyPath,
        text: 'Change',
        visuallyHiddenText: 'whether you accept the levy amount'
      }
    ])
    expect(findSummaryListRow(view, rowKeys.fullName).actions.items).toEqual([
      {
        href: changeEnterAddressPath,
        text: 'Change',
        visuallyHiddenText: 'full name'
      }
    ])
    expect(findSummaryListRow(view, rowKeys.address).actions.items).toEqual([
      {
        href: changeEnterAddressPath,
        text: 'Change',
        visuallyHiddenText: 'address'
      }
    ])
  })

  it.each([
    ['an employee', employeeData],
    ['an individual', individualData]
  ])('does not link the full name for %s', (_scenario, data) => {
    const view = getViewModel(data)

    expect(findSummaryListRow(view, rowKeys.fullName).actions).toBeUndefined()
    expect(findSummaryListRow(view, rowKeys.address).actions.items).toEqual([
      {
        href: changeEnterAddressPath,
        text: 'Change',
        visuallyHiddenText: 'address'
      }
    ])
  })

  it('omits rows whose answer is missing', () => {
    const view = getViewModel({})

    expect(findSummaryListRow(view, rowKeys.acceptLevyAmount)).toBeUndefined()
    expect(findSummaryListRow(view, rowKeys.requestingToUseAs)).toBeUndefined()
    expect(findSummaryListRow(view, rowKeys.fullName)).toBeUndefined()
    expect(findSummaryListRow(view, rowKeys.address)).toBeDefined()
  })

  it('builds the development details rows from the saved quote', () => {
    const view = getViewModel(agentData)

    expect(
      findDevelopmentDetailsRow(view, rowKeys.planningPermissionType).value.text
    ).toBe('Full planning permission')
    expect(findDevelopmentDetailsRow(view, rowKeys.housing).value.text).toBe(
      'Yes'
    )
    expect(
      findDevelopmentDetailsRow(view, rowKeys.housingUnits).value.text
    ).toBe('42')
    expect(
      findDevelopmentDetailsRow(view, rowKeys.redLineBoundary).value.text
    ).toBe('Added')
    expect(
      findDevelopmentDetailsRow(view, rowKeys.emailAddress).value.text
    ).toBe('test@example.com')
  })

  it('shows housing units of a thousand or more with a comma between the thousands', () => {
    const view = getViewModel({
      ...agentData,
      session: {
        ...agentData.session,
        quote: { ...quote, housingUnits: housingUnitsInThousands }
      }
    })

    expect(
      findDevelopmentDetailsRow(view, rowKeys.housingUnits).value.text
    ).toBe(housingUnitsInThousandsText)
  })

  it('shows the email address of the signed-in account, not the one the quote was created with', () => {
    const view = getViewModel({
      ...agentData,
      signedInUser: { ...signedInUser, email: defraIdAccountEmail }
    })
    const row = findDevelopmentDetailsRow(view, rowKeys.emailAddress)

    expect(row.value.text).toBe(defraIdAccountEmail)
    expect(row.actions).toBeUndefined()
  })

  it('omits the email address row when the signed-in user has no email address', () => {
    const view = getViewModel({
      ...agentData,
      signedInUser: { ...signedInUser, email: undefined }
    })

    expect(
      findDevelopmentDetailsRow(view, rowKeys.emailAddress)
    ).toBeUndefined()
    expect(
      findDevelopmentDetailsRow(view, rowKeys.redLineBoundary).value.text
    ).toBe('Added')
  })

  it('shows the uploaded boundary filename in place of Added', () => {
    const view = getViewModel({
      ...agentData,
      session: {
        ...agentData.session,
        quote: { ...quote, boundaryFilename: 'boundary.geojson' }
      }
    })

    expect(
      findDevelopmentDetailsRow(view, rowKeys.redLineBoundary).value.text
    ).toBe('boundary.geojson')
  })

  it('omits the housing units row when the development has no housing', () => {
    const view = getViewModel({
      ...agentData,
      session: { ...agentData.session, quote: { ...quote, isHousing: 'no' } }
    })

    expect(
      findDevelopmentDetailsRow(view, rowKeys.housingUnits)
    ).toBeUndefined()
  })

  it('exposes the confirmation checkbox options and the page links', () => {
    const view = getViewModel(agentData)

    expect(view.confirmInformationOptions).toEqual([
      {
        value: 'Yes',
        text: 'I confirm that, to the best of my knowledge and belief, the information provided in the application is true, accurate and complete.'
      }
    ])
    expect(view.reviewQuotePath).toBe(reviewQuoteDetailsPath)
    expect(view.deleteQuotePath).toBe(changeDeleteQuotePath)
  })
})
