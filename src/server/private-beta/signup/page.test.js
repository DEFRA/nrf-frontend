import {
  getByLabelText,
  getByRole,
  queryByRole,
  within
} from '@testing-library/dom'
import { config } from '../../../config/config.js'
import { acceptAnalyticsCookies } from '../../../test-utils/accept-analytics-cookies.js'
import { setupTestServer } from '../../../test-utils/setup-test-server.js'
import { setupMswServer } from '../../../test-utils/setup-msw-server.js'
import { mockPrivateBetaUsersCheck } from '../../../test-utils/mock-private-beta-users-check.js'
import { loadPage } from '../../../test-utils/load-page.js'
import { submitForm } from '../../../test-utils/submit-form.js'
import { expectInputError } from '../../../test-utils/assertions.js'
import { cookieBannerLabel } from '../../../test-utils/fixtures/cookie-banner-label.js'
import { emailErrorMessages } from '../../../test-utils/fixtures/email-error-messages.js'
import { accessPageTestsAddress } from '../../../test-utils/fixtures/ip-addresses.js'
import {
  privateBetaAccessEmailLabel,
  privateBetaAccessPageHeading
} from '../../../test-utils/fixtures/page-titles.js'
import {
  invitedEmail as validEmail,
  uninvitedEmail
} from '../../../test-utils/fixtures/private-beta.js'
import { testGtmContainerId } from '../../../test-utils/fixtures/test-gtm-container-id.js'

const pagePath = '/private-beta-signup'
const startPagePath = '/manage/start-page'
const pageTitle = `${privateBetaAccessPageHeading} - Nature restoration levy - GOV.UK`
const pageHeading = privateBetaAccessPageHeading
const sectionHeadings = [
  'Understanding how you will help shape our service in private beta',
  'Nature restoration levy'
]
const pageParagraphs = [
  'We use private beta to learn about our service and improve it before it is released to everyone.',
  'We do this by inviting a limited number of people to use our service. We listen to their feedback throughout and use it to make improvements.',
  'You can use the Manage the nature restoration levy service to:'
]
const usesOfTheService = [
  'get a quote for the nature restoration levy',
  'commit to use the nature restoration levy'
]
const inputLabel = privateBetaAccessEmailLabel
const inputHint =
  'Enter the email address that received an invitation to join the private beta'
const learnMoreLinkName =
  'Learn more about how the levy works (opens in new tab)'
const invalidEmail = 'testemail.com'

describe('Private beta access page', () => {
  const getServer = setupTestServer()
  const mswServer = setupMswServer()

  const loadForm = (cookie) =>
    loadPage({
      requestUrl: pagePath,
      server: getServer(),
      cookie
    })

  const submitEmail = (formData) =>
    submitForm({
      requestUrl: pagePath,
      server: getServer(),
      formData,
      // An address of this file's own, so that its submits are not counted with another test file's
      headers: { 'x-forwarded-for': accessPageTestsAddress }
    })

  it('should render the page title and heading', async () => {
    const document = await loadForm()
    expect(document.title).toBe(pageTitle)
    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      pageHeading
    )
  })

  it('should show the page sections in order', async () => {
    const document = await loadForm()
    const main = within(getByRole(document, 'main'))

    expect(
      main
        .getAllByRole('heading', { level: 2 })
        .map((heading) => heading.textContent.trim())
    ).toEqual(sectionHeadings)
  })

  it.each(pageParagraphs)('should show the text %s', async (text) => {
    const document = await loadForm()
    expect(
      within(getByRole(document, 'main')).getByText(text)
    ).toBeInTheDocument()
  })

  it('should list what the service is used for', async () => {
    const document = await loadForm()
    const main = within(getByRole(document, 'main'))

    expect(
      main.getAllByRole('listitem').map((item) => item.textContent.trim())
    ).toEqual(usesOfTheService)
  })

  it('should ask for an email address', async () => {
    const document = await loadForm()
    const input = getByLabelText(document, inputLabel)
    expect(input).toHaveValue('')
    expect(input).toHaveAttribute('type', 'email')
    expect(input).toHaveAttribute('autocomplete', 'email')
    expect(input).toHaveAccessibleDescription(inputHint)
    expect(getByRole(document, 'button', { name: 'Continue' })).toBeVisible()
  })

  it('should have no back link', async () => {
    const document = await loadForm()
    expect(
      queryByRole(document, 'link', { name: 'Back' })
    ).not.toBeInTheDocument()
  })

  it('should keep the Learn more link as a placeholder until its page is built', async () => {
    const document = await loadForm()
    const link = getByRole(document, 'link', { name: learnMoreLinkName })
    expect(link).toHaveAttribute('href', '#')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('should contain a CSRF token in the form', async () => {
    const document = await loadForm()
    const csrfToken = document.querySelector('form input[name="csrfToken"]')
    expect(csrfToken).toBeInTheDocument()
  })

  describe('cookie banner', () => {
    it('shows no cookie banner to a visitor who has not chosen', async () => {
      const document = await loadForm()

      expect(
        queryByRole(document, 'region', { name: cookieBannerLabel })
      ).not.toBeInTheDocument()
    })

    it('shows no cookie banner after a choice made on another page', async () => {
      const { cookie } = await acceptAnalyticsCookies({
        server: getServer()
      })

      const document = await loadPage({
        requestUrl: `${pagePath}?cookies_updated=1`,
        server: getServer(),
        cookie
      })

      expect(
        queryByRole(document, 'region', { name: cookieBannerLabel })
      ).not.toBeInTheDocument()
    })
  })

  it('should go to the start page when an invited email address is submitted', async () => {
    mockPrivateBetaUsersCheck(mswServer, { invitedEmails: [validEmail] })

    const { response } = await submitEmail({ email: validEmail })
    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(startPagePath)
  })

  it('should show the not invited error and keep the address that was refused', async () => {
    mockPrivateBetaUsersCheck(mswServer)

    const { response, cookie } = await submitEmail({ email: uninvitedEmail })
    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(`${pagePath}#`)

    const document = await loadForm(cookie)
    expectInputError({
      document,
      inputLabel,
      errorMessage: emailErrorMessages.notInvited
    })
    expect(getByLabelText(document, inputLabel)).toHaveValue(uninvitedEmail)
    expect(document.title).toBe(`Error: ${pageTitle}`)
  })

  it.each([
    {
      scenario: 'is absent',
      formData: {},
      errorMessage: emailErrorMessages.required
    },
    {
      scenario: 'is empty',
      formData: { email: '' },
      errorMessage: emailErrorMessages.required
    },
    {
      scenario: 'is only whitespace',
      formData: { email: '   ' },
      errorMessage: emailErrorMessages.required
    },
    {
      scenario: 'has no @ symbol',
      formData: { email: invalidEmail },
      errorMessage: emailErrorMessages.format
    },
    {
      scenario: 'has no domain',
      formData: { email: 'test@' },
      errorMessage: emailErrorMessages.format
    }
  ])(
    'should show an error when the email address $scenario',
    async ({ formData, errorMessage }) => {
      const { response, cookie } = await submitEmail(formData)
      expect(response.statusCode).toBe(303)
      expect(response.headers.location).toBe(`${pagePath}#`)
      const document = await loadForm(cookie)
      expectInputError({ document, inputLabel, errorMessage })
      expect(document.title).toBe(`Error: ${pageTitle}`)
    }
  )

  it('should show the invalid value as typed after a format error', async () => {
    const { cookie } = await submitEmail({ email: invalidEmail })
    const document = await loadForm(cookie)
    expect(getByLabelText(document, inputLabel)).toHaveValue(invalidEmail)
  })

  describe('Google Tag Manager', () => {
    beforeEach(() => {
      config.set('gtmId', testGtmContainerId)
    })

    afterEach(() => {
      config.set('gtmId', null)
    })

    it('should load for a visitor who has accepted analytics cookies', async () => {
      const { cookie } = await acceptAnalyticsCookies({
        server: getServer()
      })

      const document = await loadForm(cookie)
      const { getByTestId, queryByTestId } = within(document.documentElement)

      const gtmHead = getByTestId('gtm-head')
      expect(gtmHead).toHaveAttribute('nonce')
      expect(gtmHead.textContent).toContain(`'${testGtmContainerId}'`)
      expect(getByTestId('gtm-body').innerHTML).toContain(testGtmContainerId)
      expect(queryByTestId('ga-cookie-clear')).toBeNull()
    })

    it('should not load for a visitor who has not chosen', async () => {
      const document = await loadForm()
      const { queryByTestId } = within(document.documentElement)

      expect(queryByTestId('gtm-head')).toBeNull()
      expect(queryByTestId('gtm-body')).toBeNull()
    })
  })
})
