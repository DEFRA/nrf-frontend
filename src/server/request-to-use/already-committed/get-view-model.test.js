import { describe, expect, it } from 'vitest'
import getViewModel from './get-view-model.js'
import { fullQuote } from '../../../test-utils/fixtures/quote.js'

const reference = fullQuote.reference
const expectedHeading = `${reference} has already been used for a previous commitment`
const fallbackHeading =
  'This NRL reference has already been used for a previous commitment'
const enterNrlReferencePath = '/request-to-use/enter-nrl-reference'
const startPagePath = '/manage/start-page'

describe('already committed page view model', () => {
  it('should put the saved NRL reference in the heading and title', () => {
    const viewModel = getViewModel({
      session: { retrieveQuote: { nrlReference: reference } }
    })

    expect(viewModel.pageHeading).toBe(expectedHeading)
    expect(viewModel.pageTitle).toContain(expectedHeading)
  })

  it.each([
    { scenario: 'there is no session data', input: undefined },
    {
      scenario: 'the retrieve quote answers are missing',
      input: { session: {} }
    },
    {
      scenario: 'the NRL reference is missing',
      input: { session: { retrieveQuote: { hasNrlReference: 'yes' } } }
    },
    {
      scenario: 'the NRL reference is empty',
      input: { session: { retrieveQuote: { nrlReference: '' } } }
    }
  ])('should use the fallback heading when $scenario', ({ input }) => {
    expect(getViewModel(input).pageHeading).toBe(fallbackHeading)
    expect(getViewModel(input).pageTitle).toContain(fallbackHeading)
  })

  it('should link back to the enter NRL reference page and on to the start page', () => {
    const viewModel = getViewModel({
      session: { retrieveQuote: { nrlReference: reference } }
    })

    expect(viewModel.backLinkPath).toBe(enterNrlReferencePath)
    expect(viewModel.startPagePath).toBe(startPagePath)
  })
})
