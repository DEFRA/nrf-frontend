import {
  getByLabelText,
  getByRole,
  queryByRole,
  within
} from '@testing-library/dom'
import { setupTestServer } from '../../../test-utils/setup-test-server.js'
import { loadPage } from '../../../test-utils/load-page.js'
import { submitForm } from '../../../test-utils/submit-form.js'
import { assertContactDetails } from '../../../test-utils/assert-contact-details.js'
import { expectPhaseBannerSurveyLink } from '../../../test-utils/assertions.js'
import { getResponse } from '../../../test-utils/get-response.js'
import { withCompleteQuoteSession } from '../../../test-utils/with-complete-quote-session.js'
import { withValidRetrieveQuoteSession } from '../../../test-utils/with-valid-retrieve-quote-session.js'
import { habitatsRegulationsAssessmentUrl } from '../../../test-utils/fixtures/habitats-regulations-assessment-url.js'
import { requestToUseServiceName } from '../../../test-utils/fixtures/request-to-use-service-name.js'

const pagePath = '/manage/start-page'
const whatWouldYouLikeToDoPath = '/manage/what-would-you-like-to-do'
const checkYourAnswersPath = '/quote/check-your-answers'
const haveNrlReferencePath = '/request-to-use/have-nrl-reference'
const enterNrlReferencePath = '/request-to-use/enter-nrl-reference'

const newTabLinks = [
  {
    name: 'Environmental Delivery Plan (EDP) (opens in new tab)',
    href: 'https://www.gov.uk/government/collections/environmental-delivery-plans'
  },
  {
    name: 'the nature restoration levy (opens in new tab)',
    href: 'https://www.gov.uk/guidance/understanding-the-nature-restoration-fund'
  },
  {
    name: 'habitats regulations assessment (opens in new tab)',
    href: habitatsRegulationsAssessmentUrl
  }
]

const placeholderLinkNames = [
  'Learn more about telling us where your development is (opens in new tab)',
  'Learn more about creating a Defra ID account (opens in new tab)'
]

const textContent = (element) => element.textContent.trim()

describe('Start page', () => {
  const getServer = setupTestServer()

  it('should render a page heading', async () => {
    const document = await loadPage({
      requestUrl: pagePath,
      server: getServer()
    })
    expect(document.title).toBe('Nature restoration levy - GOV.UK')
    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      'Nature restoration levy'
    )
  })

  it('should show the page sections in order', async () => {
    const document = await loadPage({
      requestUrl: pagePath,
      server: getServer()
    })
    const main = within(getByRole(document, 'main'))

    expect(main.getAllByRole('heading', { level: 2 }).map(textContent)).toEqual(
      [
        'Using the nature restoration levy to disapply relevant environmental obligations',
        'Getting a quote',
        requestToUseServiceName,
        'When to pay the nature restoration levy',
        'Get help with the nature restoration levy'
      ]
    )
    expect(main.getAllByRole('heading', { level: 3 }).map(textContent)).toEqual(
      [
        'What to do with your quote',
        'What to do with your commitment certificate'
      ]
    )
  })

  it('should have no back link', async () => {
    const document = await loadPage({
      requestUrl: pagePath,
      server: getServer()
    })
    expect(
      queryByRole(document, 'link', { name: 'Back' })
    ).not.toBeInTheDocument()
  })

  it.each(newTabLinks)(
    'should open the $name link in a new tab',
    async ({ name, href }) => {
      const document = await loadPage({
        requestUrl: pagePath,
        server: getServer()
      })

      const link = getByRole(document, 'link', { name })
      expect(link).toHaveAttribute('href', href)
      expect(link).toHaveAttribute('target', '_blank')
      expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    }
  )

  it.each(placeholderLinkNames)(
    'should keep the %s link as a placeholder until its page is built',
    async (name) => {
      const document = await loadPage({
        requestUrl: pagePath,
        server: getServer()
      })

      const link = getByRole(document, 'link', { name })
      expect(link).toHaveAttribute('href', '#')
      expect(link).toHaveAttribute('target', '_blank')
      expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    }
  )

  it('should link to the generic survey from the beta banner', async () => {
    const document = await loadPage({
      requestUrl: pagePath,
      server: getServer()
    })
    expectPhaseBannerSurveyLink({ document, journey: 'Generic' })
  })

  it('should show contact details for help with the nature restoration levy', async () => {
    const document = await loadPage({
      requestUrl: pagePath,
      server: getServer()
    })
    assertContactDetails(document)
  })

  it('should redirect to the what would you like to do page when the start form is submitted', async () => {
    const { response } = await submitForm({
      requestUrl: pagePath,
      server: getServer(),
      formData: {}
    })
    expect(response.statusCode).toBe(303)
    expect(response.headers.location).toBe(whatWouldYouLikeToDoPath)
  })

  describe('starting again after providing answers', () => {
    const startAgain = (cookie) =>
      submitForm({
        requestUrl: pagePath,
        server: getServer(),
        formData: {},
        cookie
      })

    it('should leave no quote answers in the session', async () => {
      const cookie = await withCompleteQuoteSession(getServer())
      const { cookie: restartedCookie } = await startAgain(cookie)
      const response = await getResponse({
        server: getServer(),
        requestUrl: checkYourAnswersPath,
        cookie: restartedCookie
      })
      expect(response.statusCode).toBe(302)
      expect(response.headers.location).toBe(pagePath)
    })

    it('should show empty pages when the journey is restarted', async () => {
      const server = getServer()
      let { cookie } = await submitForm({
        requestUrl: haveNrlReferencePath,
        server,
        formData: { hasNrlReference: 'yes' },
        cookie: await withValidRetrieveQuoteSession(server)
      })
      ;({ cookie } = await startAgain(cookie))
      ;({ cookie } = await submitForm({
        requestUrl: whatWouldYouLikeToDoPath,
        server,
        formData: { whatWouldYouLikeToDo: 'request-to-use' },
        cookie
      }))
      const document = await loadPage({
        requestUrl: haveNrlReferencePath,
        server,
        cookie
      })
      expect(getByLabelText(document, 'Yes')).not.toBeChecked()
    })

    it('should not treat earlier pages as completed', async () => {
      const server = getServer()
      const cookie = await withValidRetrieveQuoteSession(server)
      const { cookie: restartedCookie } = await startAgain(cookie)
      const response = await getResponse({
        server,
        requestUrl: enterNrlReferencePath,
        cookie: restartedCookie
      })
      expect(response.statusCode).toBe(302)
      expect(response.headers.location).toBe(pagePath)
    })
  })
})
