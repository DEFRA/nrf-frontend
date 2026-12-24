import { getByLabelText, getByRole, getByText } from '@testing-library/dom'
import { setupTestServer } from '../../../../test-utils/setup-test-server.js'
import { setupSeededRequestToUseServer } from '../../../../test-utils/setup-seeded-request-to-use-server.js'
import { getResponse } from '../../../../test-utils/get-response.js'
import { loadPage } from '../../../../test-utils/load-page.js'
import { submitForm } from '../../../../test-utils/submit-form.js'
import { withCompleteQuoteSession } from '../../../../test-utils/with-complete-quote-session.js'
import { expectFieldsetError } from '../../../../test-utils/assertions.js'

describe('Change planning type page', () => {
  const getServer = setupTestServer()
  const getSeededServer = setupSeededRequestToUseServer()
  const reviewQuoteDetailsPath = '/request-to-use/review-quote-details'

  it('should redirect to the start page when there is no request to use session', async () => {
    const response = await getResponse({
      server: getServer(),
      requestUrl: '/request-to-use/change/planning-type',
      cookie: await withCompleteQuoteSession(getServer())
    })

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe('/manage/start-page')
  })

  it('should show the planning application type question with the saved answer and a back link to the review page', async () => {
    const cookie = await withCompleteQuoteSession(getSeededServer())

    const document = await loadPage({
      requestUrl: '/request-to-use/change/planning-type',
      server: getSeededServer(),
      cookie
    })

    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      'What type of planning application are you planning to submit?'
    )
    expect(getByLabelText(document, 'Full planning permission')).toBeChecked()
    expect(getByRole(document, 'link', { name: 'Back' })).toHaveAttribute(
      'href',
      reviewQuoteDetailsPath
    )
    expect(
      document.querySelector('input[name="csrfToken"]')
    ).toBeInTheDocument()
  })

  it('should return to the review page showing the changed planning type when a change is submitted', async () => {
    const { response, cookie } = await submitForm({
      requestUrl: '/request-to-use/change/planning-type',
      server: getSeededServer(),
      formData: { planningType: 'outline-planning-permission' },
      cookie: await withCompleteQuoteSession(getSeededServer())
    })

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(reviewQuoteDetailsPath)

    const document = await loadPage({
      requestUrl: reviewQuoteDetailsPath,
      server: getSeededServer(),
      cookie
    })

    const planningTypeValue = [
      ...document.querySelectorAll('.govuk-summary-list__value')
    ][0]
    expect(planningTypeValue).toHaveTextContent('Outline planning permission')
  })

  it('should show a validation error and keep the review back link when a change is submitted with no answer', async () => {
    const { response, cookie } = await submitForm({
      requestUrl: '/request-to-use/change/planning-type',
      server: getSeededServer(),
      formData: {},
      cookie: await withCompleteQuoteSession(getSeededServer())
    })

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(
      '/request-to-use/change/planning-type#'
    )

    const document = await loadPage({
      requestUrl: '/request-to-use/change/planning-type',
      server: getSeededServer(),
      cookie
    })

    expectFieldsetError({
      document,
      errorMessage: 'Select a planning application type'
    })
    expect(getByRole(document, 'link', { name: 'Back' })).toHaveAttribute(
      'href',
      reviewQuoteDetailsPath
    )
  })

  it('should redirect to the application type not available page when a change selects Other', async () => {
    const { response, cookie } = await submitForm({
      requestUrl: '/request-to-use/change/planning-type',
      server: getSeededServer(),
      formData: { planningType: 'other' },
      cookie: await withCompleteQuoteSession(getSeededServer())
    })

    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(
      '/request-to-use/change/application-type-not-available'
    )

    const document = await loadPage({
      requestUrl: '/request-to-use/change/application-type-not-available',
      server: getSeededServer(),
      cookie
    })

    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      'Nature restoration levy is not currently available for this planning application type'
    )
    expect(getByRole(document, 'link', { name: 'Back' })).toHaveAttribute(
      'href',
      '/request-to-use/change/planning-type'
    )
  })

  it('should keep the previous answer when the user backs out of the dropout page to the review page', async () => {
    const cookie = await withCompleteQuoteSession(getSeededServer())

    const { response } = await submitForm({
      requestUrl: '/request-to-use/change/planning-type',
      server: getSeededServer(),
      formData: { planningType: 'other' },
      cookie
    })
    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(
      '/request-to-use/change/application-type-not-available'
    )

    // The ineligible answer is not saved: the change page still shows the
    // answer from the quote, and the review page is unchanged.
    const document = await loadPage({
      requestUrl: '/request-to-use/change/planning-type',
      server: getSeededServer(),
      cookie
    })
    expect(getByLabelText(document, 'Full planning permission')).toBeChecked()
    expect(getByLabelText(document, 'Other')).not.toBeChecked()

    const reviewPage = await loadPage({
      requestUrl: reviewQuoteDetailsPath,
      server: getSeededServer(),
      cookie
    })
    const planningTypeRow = getByText(reviewPage, 'Planning permission type')
    expect(planningTypeRow.nextElementSibling).toHaveTextContent(
      'Full planning permission'
    )
  })
})
