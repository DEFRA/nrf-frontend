import { getByRole, getByLabelText } from '@testing-library/dom'
import getViewModel from './get-view-model.js'
import { setupTestServer } from '../../../test-utils/setup-test-server.js'
import { loadPage } from '../../../test-utils/load-page.js'
import { submitForm } from '../../../test-utils/submit-form.js'
import { expectFieldsetError } from '../../../test-utils/assertions.js'
import { getResponse } from '../../../test-utils/get-response.js'
import { withCompleteQuoteSession } from '../../../test-utils/with-complete-quote-session.js'
import { withValidRetrieveQuoteSession } from '../../../test-utils/with-valid-retrieve-quote-session.js'

const quoteOption = 'quote'
const requestToUseOption = 'request-to-use'
const quoteLabel = 'I want a quote for the nature restoration levy'
const requestToUseLabel =
  'I am ready to request to use the nature restoration levy'

describe('What would you like to do page', () => {
  const getServer = setupTestServer()

  it('should render all page elements', async () => {
    const document = await loadPage({
      requestUrl: '/manage/what-would-you-like-to-do',
      server: getServer()
    })
    const { pageTitle, pageHeading } = getViewModel()
    expect(document.title).toBe(pageTitle)
    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      pageHeading
    )
    expect(getByLabelText(document, quoteLabel)).not.toBeChecked()
    expect(getByLabelText(document, requestToUseLabel)).not.toBeChecked()
    expect(
      getByLabelText(document, requestToUseLabel)
    ).toHaveAccessibleDescription(
      'Do this as part of your planning application. You will need the NRL reference from your quote email.'
    )
  })

  it('should link back to the start page', async () => {
    const document = await loadPage({
      requestUrl: '/manage/what-would-you-like-to-do',
      server: getServer()
    })
    expect(getByRole(document, 'link', { name: 'Back' })).toHaveAttribute(
      'href',
      '/manage/start-page'
    )
  })

  it('should contain a CSRF token in the form', async () => {
    const document = await loadPage({
      requestUrl: '/manage/what-would-you-like-to-do',
      server: getServer()
    })
    const csrfToken = document.querySelector('form input[name="csrfToken"]')
    expect(csrfToken).toBeInTheDocument()
  })

  it.each([
    {
      option: quoteOption,
      nextPage: '/quote/planning-type'
    },
    {
      option: requestToUseOption,
      nextPage: '/request-to-use/have-nrl-reference'
    }
  ])(
    'should redirect to $nextPage when "$option" is selected',
    async ({ option, nextPage }) => {
      const { response } = await submitForm({
        requestUrl: '/manage/what-would-you-like-to-do',
        server: getServer(),
        formData: { whatWouldYouLikeToDo: option }
      })
      expect(response.statusCode).toBe(303)
      expect(response.headers.location).toBe(nextPage)
    }
  )

  it('should show a validation error after continuing without selecting an option', async () => {
    const { response, cookie } = await submitForm({
      requestUrl: '/manage/what-would-you-like-to-do',
      server: getServer(),
      formData: {}
    })
    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe('/manage/what-would-you-like-to-do#')
    const document = await loadPage({
      requestUrl: '/manage/what-would-you-like-to-do',
      server: getServer(),
      cookie
    })
    expectFieldsetError({
      document,
      errorMessage: 'Select what you would like to do'
    })
    expect(document.title).toBe(`Error: ${getViewModel().pageTitle}`)
  })

  it.each([
    { option: quoteOption, label: quoteLabel },
    { option: requestToUseOption, label: requestToUseLabel }
  ])(
    'should show the previous selection of "$option" when returning to the page',
    async ({ option, label }) => {
      const { cookie } = await submitForm({
        requestUrl: '/manage/what-would-you-like-to-do',
        server: getServer(),
        formData: { whatWouldYouLikeToDo: option }
      })
      const document = await loadPage({
        requestUrl: '/manage/what-would-you-like-to-do',
        server: getServer(),
        cookie
      })
      expect(getByLabelText(document, label)).toBeChecked()
    }
  )

  it('should clear the quote answers when request to use is chosen', async () => {
    const cookie = await withCompleteQuoteSession(getServer())
    const { cookie: updatedCookie } = await submitForm({
      requestUrl: '/manage/what-would-you-like-to-do',
      server: getServer(),
      formData: { whatWouldYouLikeToDo: requestToUseOption },
      cookie
    })
    const response = await getResponse({
      server: getServer(),
      requestUrl: '/quote/check-your-answers',
      cookie: updatedCookie
    })
    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe('/manage/start-page')
  })

  it('should clear the request to use answers when quote is chosen', async () => {
    const cookie = await withValidRetrieveQuoteSession(getServer())
    const { cookie: updatedCookie } = await submitForm({
      requestUrl: '/manage/what-would-you-like-to-do',
      server: getServer(),
      formData: { whatWouldYouLikeToDo: quoteOption },
      cookie
    })
    const response = await getResponse({
      server: getServer(),
      requestUrl: '/request-to-use/enter-nrl-reference',
      cookie: updatedCookie
    })
    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe('/manage/start-page')
  })

  it('should keep the quote answers when quote is chosen again', async () => {
    const cookie = await withCompleteQuoteSession(getServer())
    const { cookie: updatedCookie } = await submitForm({
      requestUrl: '/manage/what-would-you-like-to-do',
      server: getServer(),
      formData: { whatWouldYouLikeToDo: quoteOption },
      cookie
    })
    const response = await getResponse({
      server: getServer(),
      requestUrl: '/quote/check-your-answers',
      cookie: updatedCookie
    })
    expect(response.statusCode).toBe(200)
  })
})
