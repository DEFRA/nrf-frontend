import { getByRole } from '@testing-library/dom'
import { loadPage } from '../../../../test-utils/load-page.js'
import { getResponse } from '../../../../test-utils/get-response.js'
import { followBackLink } from '../../../../test-utils/follow-back-link.js'
import { withValidQuoteSession } from '../../../../test-utils/with-valid-quote-session.js'
import { setupChangePlanningPageTest } from '../../../../test-utils/setup-change-planning-page-test.js'

const pagePath = '/request-to-use/change/not-enough-capacity'
const startPagePath = '/manage/start-page'
const checkYourAnswersBackLinkPath =
  '/request-to-use/check-your-answers?change=true'
const checkYourAnswersHeading = 'Check your answers'
const expectedHeading = 'Not enough capacity remaining'

describe('Change not enough capacity remaining page', () => {
  const { getServer, signedInCookie, seedSession } =
    setupChangePlanningPageTest()

  it('should show the not enough capacity remaining page', async () => {
    const document = await loadPage({
      requestUrl: pagePath,
      server: getServer(),
      cookie: await signedInCookie()
    })

    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      expectedHeading
    )
  })

  it('should send the Back link to the check your answers page', async () => {
    const document = await loadPage({
      requestUrl: pagePath,
      server: getServer(),
      cookie: await signedInCookie()
    })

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
      checkYourAnswersHeading
    )
  })

  it('should redirect to the start page without a request to use session', async () => {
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
