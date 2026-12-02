import { getByRole, getByLabelText, queryByRole } from '@testing-library/dom'
import { config } from '../../../config/config.js'
import { setupTestServer } from '../../../test-utils/setup-test-server.js'
import { loadPage } from '../../../test-utils/load-page.js'
import { getResponse } from '../../../test-utils/get-response.js'
import { followBackLink } from '../../../test-utils/follow-back-link.js'
import { withSavedNrlReferenceSession } from '../../../test-utils/with-saved-nrl-reference-session.js'
import { fullQuote } from '../../../test-utils/fixtures/quote.js'

const pagePath = '/request-to-use/already-committed'
const enterNrlReferencePath = '/request-to-use/enter-nrl-reference'
const enterNrlReferenceHeading = 'Enter your NRL reference'
const startPagePath = '/manage/start-page'
const expectedHeading = `${fullQuote.reference} has already been used for a previous commitment`
const quoteLinkName = 'get a quote at any time'
const paragraphs = [
  'This NRL reference has already been used to commit to using the nature restoration levy.',
  'To request to use the nature restoration levy, you will need to use the NRL reference on the quote email you were sent.',
  'If you want to get another quote, you can get a quote at any time.'
]

describe('NRL reference has already been used for a previous commitment page', () => {
  const getServer = setupTestServer()

  const load = async (cookie) =>
    loadPage({ requestUrl: pagePath, server: getServer(), cookie })

  it('should show the entered NRL reference in the heading and title', async () => {
    const document = await load(await withSavedNrlReferenceSession(getServer()))

    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      new RegExp(`^${expectedHeading}$`)
    )
    expect(document.title).toMatch(new RegExp(`^${expectedHeading}`))
  })

  it('should redirect to the start page when no NRL reference is saved', async () => {
    const response = await getResponse({
      server: getServer(),
      requestUrl: pagePath
    })

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe(startPagePath)
  })

  it.each(paragraphs)('should show the text "%s"', async (paragraph) => {
    const document = await load(await withSavedNrlReferenceSession(getServer()))

    expect(getByRole(document, 'main')).toHaveTextContent(paragraph)
  })

  it('should have no form or Continue button', async () => {
    const document = await load(await withSavedNrlReferenceSession(getServer()))

    expect(document.querySelector('main form')).toBeNull()
    expect(queryByRole(document, 'button', { name: 'Continue' })).toBeNull()
  })

  it('should link back to the enter your NRL reference page', async () => {
    const document = await load(await withSavedNrlReferenceSession(getServer()))

    expect(getByRole(document, 'link', { name: 'Back' })).toHaveAttribute(
      'href',
      enterNrlReferencePath
    )
  })

  it('should return to the enter your NRL reference page, with the reference still filled in, when the back link is followed', async () => {
    const server = getServer()
    const cookie = await withSavedNrlReferenceSession(server)
    const backPath = await followBackLink({
      requestUrl: pagePath,
      server,
      cookie
    })

    const document = await loadPage({ requestUrl: backPath, server, cookie })

    expect(getByRole(document, 'heading', { level: 1 })).toHaveTextContent(
      enterNrlReferenceHeading
    )
    expect(getByLabelText(document, enterNrlReferenceHeading)).toHaveValue(
      fullQuote.reference
    )
  })

  it(`should link ${quoteLinkName} to the start page`, async () => {
    const document = await load(await withSavedNrlReferenceSession(getServer()))

    expect(
      getByRole(document, 'link', { name: quoteLinkName })
    ).toHaveAttribute('href', startPagePath)
  })

  it(`should show the start page when ${quoteLinkName} is followed`, async () => {
    const server = getServer()
    const cookie = await withSavedNrlReferenceSession(server)
    const document = await load(cookie)
    const href = getByRole(document, 'link', {
      name: quoteLinkName
    }).getAttribute('href')

    const startPage = await loadPage({ requestUrl: href, server, cookie })

    expect(getByRole(startPage, 'heading', { level: 1 })).toHaveTextContent(
      config.get('serviceName')
    )
  })
})
