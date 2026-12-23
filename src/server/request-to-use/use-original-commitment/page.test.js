import { getByRole, getByText, queryByText, within } from '@testing-library/dom'
import { loadPage } from '../../../test-utils/load-page.js'
import { getResponse } from '../../../test-utils/get-response.js'
import { followBackLink } from '../../../test-utils/follow-back-link.js'
import { withCompleteQuoteSession } from '../../../test-utils/with-complete-quote-session.js'
import { withValidQuoteSession } from '../../../test-utils/with-valid-quote-session.js'
import { setupChangePlanningPageTest } from '../../../test-utils/setup-change-planning-page-test.js'
import {
  enterOriginalReferencePageHeading,
  useOriginalCommitmentPageHeading
} from '../../../test-utils/fixtures/page-titles.js'
import {
  originalHousingUnits,
  originalHousingUnitsText,
  originalNrlReference
} from '../../../test-utils/fixtures/quote.js'

const pagePath = '/request-to-use/use-original-commitment'
const startPagePath = '/manage/start-page'
const enterOriginalReferencePath = '/request-to-use/original-reference'
const planningAuthoritySentence =
  'Your local planning authority should already have this commitment certificate.'
const unitsSentencePattern = /was for [\d,]+ housing units/

describe('You can use your original commitment certificate page', () => {
  const { getServer, seedSession, load } = setupChangePlanningPageTest()

  beforeEach(() => {
    seedSession({ originalNrlReference, originalHousingUnits })
  })

  it('should render the heading and title', async () => {
    const document = await load(pagePath)

    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      useOriginalCommitmentPageHeading
    )
    expect(document.title).toMatch(
      new RegExp(`^${useOriginalCommitmentPageHeading}`)
    )
  })

  it('should say which certificate and how many housing units it was for', async () => {
    const document = await load(pagePath)

    expect(
      getByText(
        document,
        `Your original commitment certificate ${originalNrlReference} was for ${originalHousingUnitsText} housing units.`
      )
    ).toBeInTheDocument()
  })

  it('should say how many housing units the certificate was for without naming it when no original reference is saved', async () => {
    seedSession({ originalHousingUnits })

    const document = await load(pagePath)

    expect(
      getByText(
        document,
        `Your original commitment certificate was for ${originalHousingUnitsText} housing units.`
      )
    ).toBeInTheDocument()
  })

  it('should leave out how many housing units the certificate was for when none are saved', async () => {
    seedSession({ originalNrlReference })

    const document = await load(pagePath)

    expect(queryByText(document, unitsSentencePattern)).toBeNull()
  })

  it('should tell the user the local planning authority should already have the certificate', async () => {
    const document = await load(pagePath)

    expect(getByText(document, planningAuthoritySentence)).toBeInTheDocument()
  })

  it('should have no form, button or link to carry on with', async () => {
    const document = await load(pagePath)

    const main = within(getByRole(document, 'main'))
    expect(main.queryByRole('form')).toBeNull()
    expect(main.queryByRole('button')).toBeNull()
    expect(main.queryByRole('link')).toBeNull()
  })

  it('should send the Back link to the enter the original reference page', async () => {
    const document = await load(pagePath)

    expect(getByRole(document, 'link', { name: 'Back' })).toHaveAttribute(
      'href',
      enterOriginalReferencePath
    )
  })

  it('should return to the enter the original reference page when the Back link is followed', async () => {
    const cookie = await withCompleteQuoteSession(getServer())

    const backPath = await followBackLink({
      requestUrl: pagePath,
      server: getServer(),
      cookie
    })
    const document = await loadPage({
      requestUrl: backPath,
      server: getServer(),
      cookie
    })

    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      enterOriginalReferencePageHeading
    )
  })

  it('should redirect to the start page without a valid session', async () => {
    seedSession(null)

    const response = await getResponse({
      server: getServer(),
      requestUrl: pagePath
    })

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe(startPagePath)
  })

  it('should redirect to the start page when the saved quote is incomplete', async () => {
    const response = await getResponse({
      server: getServer(),
      requestUrl: pagePath,
      cookie: await withValidQuoteSession(getServer())
    })

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe(startPagePath)
  })
})
