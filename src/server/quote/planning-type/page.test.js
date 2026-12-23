import { getByRole, getByLabelText } from '@testing-library/dom'
import getViewModel from './get-view-model.js'
import { setupTestServer } from '../../../test-utils/setup-test-server.js'
import { loadPage } from '../../../test-utils/load-page.js'
import { submitForm } from '../../../test-utils/submit-form.js'
import { withValidQuoteSession } from '../../../test-utils/with-valid-quote-session.js'
import { withCompleteQuoteSession } from '../../../test-utils/with-complete-quote-session.js'
import {
  expectFieldsetError,
  expectPhaseBannerSurveyLink
} from '../../../test-utils/assertions.js'

describe('Planning type page', () => {
  const getServer = setupTestServer()
  const pagePath = '/quote/planning-type'
  const changeUrl = '/quote/planning-type?change=true'
  const dropoutChangeUrl = '/quote/application-type-not-available?change=true'
  let sessionCookie

  beforeEach(
    async () => (sessionCookie = await withValidQuoteSession(getServer()))
  )

  it('should render all page elements', async () => {
    const document = await loadPage({
      requestUrl: '/quote/planning-type',
      server: getServer(),
      cookie: sessionCookie
    })
    const { pageTitle, pageHeading } = getViewModel()
    expect(document.title).toBe(pageTitle)
    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      pageHeading
    )
    expect(getByRole(document, 'link', { name: 'Back' })).toHaveAttribute(
      'href',
      '/manage/what-would-you-like-to-do'
    )
    expect(
      getByLabelText(document, 'Full planning permission')
    ).not.toBeChecked()
    expect(
      getByLabelText(document, 'Outline planning permission')
    ).not.toBeChecked()
    expect(
      getByLabelText(document, 'Hybrid planning permission')
    ).not.toBeChecked()
    expect(getByLabelText(document, 'Other')).not.toBeChecked()
    const csrfToken = document.querySelector('form input[name="csrfToken"]')
    expect(csrfToken).toBeInTheDocument()
  })

  it('should link to the quote survey from the beta banner', async () => {
    const document = await loadPage({
      requestUrl: pagePath,
      server: getServer(),
      cookie: sessionCookie
    })
    expectPhaseBannerSurveyLink({ document, journey: 'Quote' })
  })

  it('should link back to check-your-answers when loaded with change=true', async () => {
    const document = await loadPage({
      requestUrl: changeUrl,
      server: getServer(),
      cookie: sessionCookie
    })
    expect(getByRole(document, 'link', { name: 'Back' })).toHaveAttribute(
      'href',
      '/quote/check-your-answers'
    )
  })

  it('should redirect back to check-your-answers when a change is submitted', async () => {
    const { response } = await submitForm({
      requestUrl: changeUrl,
      server: getServer(),
      formData: { planningType: 'full-planning-permission' },
      cookie: sessionCookie
    })
    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe('/quote/check-your-answers')
  })

  it('should keep change mode when a change submission fails validation', async () => {
    const { response, cookie } = await submitForm({
      requestUrl: changeUrl,
      server: getServer(),
      formData: {},
      cookie: sessionCookie
    })
    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(`${changeUrl}#`)
    const document = await loadPage({
      requestUrl: changeUrl,
      server: getServer(),
      cookie
    })
    expectFieldsetError({
      document,
      errorMessage: 'Select a planning application type'
    })
    expect(getByRole(document, 'link', { name: 'Back' })).toHaveAttribute(
      'href',
      '/quote/check-your-answers'
    )
  })

  it('should redirect straight to application-type-not-available (with change=true) when a change selects Other', async () => {
    const { response } = await submitForm({
      requestUrl: changeUrl,
      server: getServer(),
      formData: { planningType: 'other' },
      cookie: sessionCookie
    })
    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(dropoutChangeUrl)
  })

  it('should return to check-your-answers when a change selects a valid type after backing out of the dropout page', async () => {
    const { response } = await submitForm({
      requestUrl: changeUrl,
      server: getServer(),
      formData: { planningType: 'other' },
      cookie: sessionCookie
    })
    expect(response.headers.location).toBe(dropoutChangeUrl)

    // Follow the dropout page's back link (it carries change=true), then
    // submit a valid planning type — the journey must return to CYA, not
    // restart from confirm-housing.
    const document = await loadPage({
      requestUrl: dropoutChangeUrl,
      server: getServer(),
      cookie: sessionCookie
    })
    expect(getByRole(document, 'link', { name: 'Back' })).toHaveAttribute(
      'href',
      changeUrl
    )

    const { response: retryResponse } = await submitForm({
      requestUrl: changeUrl,
      server: getServer(),
      formData: { planningType: 'full-planning-permission' },
      cookie: sessionCookie
    })
    expect(retryResponse.statusCode).toBe(303)
    expect(retryResponse.headers.location).toBe('/quote/check-your-answers')
  })

  it('should keep the previous answer when the user backs out of the dropout page to check-your-answers', async () => {
    const cookie = await withCompleteQuoteSession(getServer())

    const { response } = await submitForm({
      requestUrl: changeUrl,
      server: getServer(),
      formData: { planningType: 'other' },
      cookie
    })
    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(dropoutChangeUrl)

    const document = await loadPage({
      requestUrl: changeUrl,
      server: getServer(),
      cookie
    })
    expect(getByLabelText(document, 'Full planning permission')).toBeChecked()
    expect(getByLabelText(document, 'Other')).not.toBeChecked()

    const checkYourAnswers = await loadPage({
      requestUrl: '/quote/check-your-answers',
      server: getServer(),
      cookie
    })
    expect(
      getByRole(checkYourAnswers, 'heading', { level: 1 })
    ).toHaveTextContent('Check your answers')
    expect(
      checkYourAnswers.querySelector('.govuk-summary-list')
    ).toHaveTextContent('Full planning permission')
  })

  it('should show a validation error after an invalid form submission', async () => {
    const { response, cookie } = await submitForm({
      requestUrl: '/quote/planning-type',
      server: getServer(),
      formData: {},
      cookie: sessionCookie
    })
    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe('/quote/planning-type#')
    const document = await loadPage({
      requestUrl: '/quote/planning-type',
      server: getServer(),
      cookie
    })
    expectFieldsetError({
      document,
      errorMessage: 'Select a planning application type'
    })
  })

  it('should redirect to the next page on valid submission', async () => {
    const { response } = await submitForm({
      requestUrl: '/quote/planning-type',
      server: getServer(),
      formData: { planningType: 'full-planning-permission' },
      cookie: sessionCookie
    })
    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBeDefined()
  })

  it('should redirect to application-type-not-available when Other is selected', async () => {
    const { response } = await submitForm({
      requestUrl: '/quote/planning-type',
      server: getServer(),
      formData: { planningType: 'other' },
      cookie: sessionCookie
    })
    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(
      '/quote/application-type-not-available'
    )
  })

  it('should remember a first-run Other selection', async () => {
    const { cookie } = await submitForm({
      requestUrl: '/quote/planning-type',
      server: getServer(),
      formData: { planningType: 'other' },
      cookie: sessionCookie
    })
    const document = await loadPage({
      requestUrl: '/quote/planning-type',
      server: getServer(),
      cookie
    })
    expect(getByLabelText(document, 'Other')).toBeChecked()
  })

  it("should remember the user's previous selection", async () => {
    const { cookie } = await submitForm({
      requestUrl: '/quote/planning-type',
      server: getServer(),
      formData: { planningType: 'outline-planning-permission' },
      cookie: sessionCookie
    })
    const document = await loadPage({
      requestUrl: '/quote/planning-type',
      server: getServer(),
      cookie
    })
    expect(
      getByLabelText(document, 'Outline planning permission')
    ).toBeChecked()
    expect(
      getByLabelText(document, 'Full planning permission')
    ).not.toBeChecked()
  })
})
