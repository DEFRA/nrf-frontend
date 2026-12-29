import { describe, it, expect } from 'vitest'
import { notEnoughCapacityPageHeading as pageHeading } from '../../../test-utils/fixtures/page-titles.js'
import getViewModel from './get-view-model.js'

describe('Not enough capacity remaining view model', () => {
  it('should use the heading in the title', () => {
    const viewModel = getViewModel()

    expect(viewModel.pageHeading).toBe(pageHeading)
    expect(viewModel.pageTitle).toContain(pageHeading)
  })

  it('should link back to the review and amend page', () => {
    expect(getViewModel().backLinkPath).toBe(
      '/request-to-use/review-quote-details'
    )
  })

  it('should link back to the check your answers page when sent from there', () => {
    const viewModel = getViewModel({ query: { change: 'true' } })

    expect(viewModel.backLinkPath).toBe(
      '/request-to-use/check-your-answers?change=true'
    )
  })
})
