import { getByRole, getByText, queryByRole } from '@testing-library/dom'
import { loadPage } from '../../../test-utils/load-page.js'
import { getResponse } from '../../../test-utils/get-response.js'
import { followBackLink } from '../../../test-utils/follow-back-link.js'
import { withCompleteQuoteSession } from '../../../test-utils/with-complete-quote-session.js'
import { withValidQuoteSession } from '../../../test-utils/with-valid-quote-session.js'
import { setupChangePlanningPageTest } from '../../../test-utils/setup-change-planning-page-test.js'
import { fullQuote } from '../../../test-utils/fixtures/quote.js'
import { habitatsRegulationsAssessmentUrl } from '../../../test-utils/fixtures/habitats-regulations-assessment-url.js'

const pagePath = '/request-to-use/not-enough-capacity'
const startPagePath = '/manage/start-page'
const reviewQuoteDetailsPath = '/request-to-use/review-quote-details'
const reviewQuoteDetailsHeading = `Review and amend the quote details for ${fullQuote.reference}`
const checkYourAnswersBackLinkPath =
  '/request-to-use/check-your-answers?change=true'
const checkYourAnswersHeading = 'Check your answers'
const expectedHeading = 'Not enough capacity remaining'

describe('Not enough capacity remaining page', () => {
  const { getServer, signedInCookie, seedSession } =
    setupChangePlanningPageTest()

  const load = async (requestUrl = pagePath) =>
    loadPage({
      requestUrl,
      server: getServer(),
      cookie: await withCompleteQuoteSession(getServer())
    })

  it('should render the heading and title', async () => {
    const document = await load()

    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      expectedHeading
    )
    expect(document.title).toMatch(new RegExp(`^${expectedHeading}`))
  })

  it.each([
    'This Environmental Delivery Plan (EDP) in this area does not have enough capacity remaining for this number of houses.',
    'Please use the existing Habitat Regulations to meet your environmental obligations.'
  ])('should show the sentence "%s"', async (sentence) => {
    const document = await load()

    expect(getByText(document, sentence)).toBeInTheDocument()
  })

  it('should have no form or Continue button', async () => {
    const document = await load()

    expect(document.querySelector('main form')).toBeNull()
    expect(queryByRole(document, 'button', { name: 'Continue' })).toBeNull()
  })

  it('should send the Back link to the review and amend page', async () => {
    const document = await load()

    expect(getByRole(document, 'link', { name: 'Back' })).toHaveAttribute(
      'href',
      reviewQuoteDetailsPath
    )
  })

  it('should return to the review and amend page when the Back link is followed', async () => {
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
      reviewQuoteDetailsHeading
    )
  })

  it('should send the Back link to the check your answers page when sent from there', async () => {
    const document = await load(`${pagePath}?change=true`)

    expect(getByRole(document, 'link', { name: 'Back' })).toHaveAttribute(
      'href',
      checkYourAnswersBackLinkPath
    )
  })

  it('should return to the check your answers page when the Back link is followed', async () => {
    // That page renders only for a complete request; the amendment answer is
    // the one answer the seeded session leaves out
    seedSession({ variation: 'no' })
    const cookie = await signedInCookie()

    const backPath = await followBackLink({
      requestUrl: `${pagePath}?change=true`,
      server: getServer(),
      cookie
    })
    const document = await loadPage({
      requestUrl: backPath,
      server: getServer(),
      cookie
    })

    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      checkYourAnswersHeading
    )
  })

  it('should leave the Learn about capacity link going nowhere, in a new tab', async () => {
    const document = await load()

    const link = getByRole(document, 'link', {
      name: 'Learn about capacity (opens in new tab)'
    })
    expect(link).toHaveAttribute('href', '#')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noreferrer noopener')
  })

  it('should open the Habitat Regulations guidance in a new tab', async () => {
    const document = await load()

    const link = getByRole(document, 'link', {
      name: 'Find out about Habitat Regulations (opens in new tab)'
    })
    expect(link).toHaveAttribute('href', habitatsRegulationsAssessmentUrl)
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noreferrer noopener')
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
