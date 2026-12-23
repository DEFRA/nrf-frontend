import { describe, expect, it } from 'vitest'
import getViewModel from './get-view-model.js'
import { findSummaryListRow } from '../../../test-utils/find-summary-list-row.js'
import { reviewQuoteSession } from '../../../test-utils/fixtures/session.js'
import {
  housingUnitsInThousands,
  housingUnitsInThousandsText
} from '../../../test-utils/fixtures/quote.js'
import {
  defraIdAccountEmail,
  mockUser,
  mockUserWithoutEmail
} from '../../../test-utils/fixtures/mock-user.js'

const completeQuote = reviewQuoteSession.quote

// The heading names the NRL reference, which lives in the request to use
// session rather than the quote session.
const viewFor = (quote, signedInUser) =>
  getViewModel({
    session: { quote, requestToUse: reviewQuoteSession.requestToUse },
    signedInUser
  })

// Row keys and change link hidden texts are the user-visible summary list
// contract; consts keep each literal to one occurrence (SonarQube S1192).
const rowKeys = {
  planningType: 'Planning permission type',
  housing: 'Housing',
  housingUnits: 'Number of housing units',
  boundary: 'Red line boundary',
  email: 'Email address'
}

const expectedRowKeys = [
  rowKeys.planningType,
  rowKeys.housing,
  rowKeys.housingUnits,
  rowKeys.boundary,
  rowKeys.email
]

const boundaryHiddenText = 'red line boundary'
const uploadedBoundaryHiddenText = 'uploaded red line boundary'

describe('Review and amend your quote details view model', () => {
  it('returns the page heading and title', () => {
    const view = viewFor(completeQuote)

    expect(view.pageHeading).toBe(
      'Review and amend the quote details for NRL-123456'
    )
    expect(view.pageTitle).toBe(
      'Review and amend the quote details for NRL-123456 - Nature restoration levy - GOV.UK'
    )
  })

  it('builds the summary rows in order with the saved answers', () => {
    const view = viewFor(completeQuote)

    expect(view.rows.map((row) => row.key.text)).toEqual(expectedRowKeys)
    expect(view.rows.map((row) => row.value.text)).toEqual([
      'Full planning permission',
      'Yes',
      '42',
      'Added',
      'test@example.com'
    ])
  })

  it('shows housing units of a thousand or more with a comma between the thousands', () => {
    const view = viewFor({
      ...completeQuote,
      housingUnits: housingUnitsInThousands
    })

    expect(findSummaryListRow(view, rowKeys.housingUnits).value.text).toBe(
      housingUnitsInThousandsText
    )
  })

  it('links the planning permission type change to the change planning type page', () => {
    const row = findSummaryListRow(viewFor(completeQuote), rowKeys.planningType)

    expect(row.actions.items).toEqual([
      {
        href: '/request-to-use/change/planning-type',
        text: 'Change',
        visuallyHiddenText: 'planning permission type'
      }
    ])
  })

  it.each([
    [
      rowKeys.housing,
      'whether you are developing housing',
      '/request-to-use/change/confirm-housing'
    ],
    [
      rowKeys.housingUnits,
      'number of housing units',
      '/request-to-use/change/unit-number'
    ]
  ])(
    'links the %s change to the change alias page',
    (key, hiddenText, href) => {
      const row = findSummaryListRow(viewFor(completeQuote), key)

      expect(row.actions.items).toEqual([
        { href, text: 'Change', visuallyHiddenText: hiddenText }
      ])
    }
  )

  it.each([
    ['when signed out', undefined, 'test@example.com'],
    [
      'when signed in with an email address different from the quote email',
      { email: defraIdAccountEmail },
      defraIdAccountEmail
    ],
    [
      'when signed in with the same email address as the quote',
      { email: mockUser.email },
      'test@example.com'
    ]
  ])(
    'shows the email address the request is made under %s',
    (_scenario, signedInUser, expectedEmail) => {
      const row = findSummaryListRow(
        viewFor(completeQuote, signedInUser),
        rowKeys.email
      )

      expect(row.value.text).toBe(expectedEmail)
      expect(row.actions).toBeUndefined()
    }
  )

  it('omits the email address row when the signed-in user has no email address', () => {
    const view = viewFor(completeQuote, mockUserWithoutEmail)

    expect(findSummaryListRow(view, rowKeys.email)).toBeUndefined()
    expect(view.rows.map((row) => row.key.text)).toEqual(
      expectedRowKeys.filter((key) => key !== rowKeys.email)
    )
  })

  it('omits rows whose answers are missing', () => {
    const view = viewFor({})

    expect(view.rows.map((row) => row.key.text)).toEqual([rowKeys.boundary])
    expect(findSummaryListRow(view, rowKeys.boundary).value.text).toBe(
      'Not added'
    )
  })

  it('omits the number of housing units row when it has not been answered', () => {
    const view = viewFor({ ...completeQuote, housingUnits: null })

    expect(view.rows.map((row) => row.key.text)).not.toContain(
      rowKeys.housingUnits
    )
  })

  it('shows No and omits the housing units row when there is no housing', () => {
    const view = viewFor({ ...completeQuote, isHousing: 'no' })

    expect(findSummaryListRow(view, rowKeys.housing).value.text).toBe('No')
    expect(view.rows.map((row) => row.key.text)).not.toContain(
      rowKeys.housingUnits
    )
  })

  it.each([
    {
      scenario: 'an uploaded boundary file',
      quote: {
        ...completeQuote,
        boundaryEntryType: 'upload',
        boundaryFilename: 'site-plan.geojson'
      },
      text: 'site-plan.geojson',
      hiddenText: uploadedBoundaryHiddenText
    },
    {
      scenario: 'a boundary drawn before an abandoned switch to upload',
      quote: {
        ...completeQuote,
        boundaryEntryType: 'upload',
        boundaryFilename: null
      },
      text: 'Added',
      hiddenText: boundaryHiddenText
    },
    {
      scenario: 'a file uploaded before an abandoned switch to drawing',
      quote: {
        ...completeQuote,
        boundaryEntryType: 'draw',
        boundaryFilename: 'old-boundary.geojson'
      },
      text: 'old-boundary.geojson',
      hiddenText: uploadedBoundaryHiddenText
    },
    {
      scenario: 'no boundary added',
      quote: {
        ...completeQuote,
        boundaryEntryType: null,
        boundaryGeojson: null
      },
      text: 'Not added',
      hiddenText: boundaryHiddenText
    }
  ])('shows "$text" for $scenario', ({ quote, text, hiddenText }) => {
    const row = findSummaryListRow(viewFor(quote), rowKeys.boundary)

    expect(row.value.text).toBe(text)
    expect(row.actions.items).toEqual([
      {
        href: '/request-to-use/change/boundary-type',
        text: 'Change',
        visuallyHiddenText: hiddenText
      }
    ])
  })
})
